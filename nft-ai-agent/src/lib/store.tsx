// Central application store: state container, persistence and optional
// Supabase synchronization.
//
// * Local demo mode  → everything persists to localStorage (clearly labelled).
// * Supabase mode    → tables from supabase/schema.sql are loaded/saved with
//                      RLS enforced; failures surface as real error messages
//                      (never faked as success) and fall back to local data
//                      with a visible warning banner.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Activity,
  ActivityKind,
  Agent,
  AgentLog,
  AgentTask,
  AiSettings,
  ApiConnection,
  Approval,
  AppData,
  Artwork,
  ChatMessage,
  Collection,
  Conversation,
  MemoryItem,
  NftProject,
  NotificationPrefs,
  Plan,
  PlatformSettings,
  Profile,
  ResearchReport,
  Role,
  TaskStatus,
  WatchItem,
  UsageRow,
} from './types';
import { seedAppData } from './demoData';
import { nowIso, uid } from './format';
import { supabase, supabaseConfigured } from './supabase';
import { useAuth } from './auth';

const STATE_KEY = 'nftai:state_v1';

export type StoreMode = 'demo' | 'supabase';

export interface ActionResult {
  ok: boolean;
  error?: string;
  info?: string;
}

interface StoreCtx {
  data: AppData;
  mode: StoreMode;
  warnings: string[];
  ready: boolean;
  /* projects */
  saveProject(input: Partial<NftProject> & { name: string }): Promise<ActionResult>;
  removeProject(id: string): Promise<ActionResult>;
  /* collections */
  saveCollection(input: Partial<Collection> & { name: string }): Promise<ActionResult>;
  removeCollection(id: string): Promise<ActionResult>;
  /* artworks */
  saveArtwork(input: Partial<Artwork> & { title: string; imageUrl: string }): Promise<ActionResult>;
  removeArtwork(id: string): Promise<ActionResult>;
  /* watchlist */
  addWatch(input: { slug: string; name: string; category?: string; notes?: string; source?: string }): Promise<ActionResult>;
  updateWatch(id: string, patch: Partial<WatchItem>): Promise<ActionResult>;
  removeWatch(id: string): Promise<ActionResult>;
  /* reports */
  addReport(input: Omit<ResearchReport, 'id' | 'userId' | 'createdAt'>): Promise<ActionResult>;
  removeReport(id: string): Promise<ActionResult>;
  /* chat */
  createConversation(title: string, category: Conversation['category']): Promise<Conversation | null>;
  deleteConversation(id: string): Promise<ActionResult>;
  clearConversation(id: string): Promise<ActionResult>;
  addChatMessage(input: { conversationId: string; role: 'user' | 'assistant'; content: string; demo?: boolean }): Promise<ActionResult>;
  /* activity */
  log(action: string, detail: string, kind?: ActivityKind): void;
  /* agents */
  createTask(input: Pick<AgentTask, 'title' | 'objective' | 'agent' | 'priority'> & { deadline?: string }): Promise<ActionResult>;
  updateTask(id: string, patch: Partial<AgentTask>): Promise<ActionResult>;
  removeTask(id: string): Promise<ActionResult>;
  resolveApproval(id: string, status: 'approved' | 'rejected'): Promise<ActionResult>;
  addMemory(input: Pick<MemoryItem, 'kind' | 'label' | 'content'>): Promise<ActionResult>;
  removeMemory(id: string): Promise<ActionResult>;
  addAgentLog(input: Omit<AgentLog, 'id'>): Promise<ActionResult>;
  /* admin */
  setRole(userId: string, role: Role): Promise<ActionResult>;
  setUserStatus(userId: string, status: 'active' | 'suspended'): Promise<ActionResult>;
  saveAiSettings(patch: Partial<AiSettings>): Promise<ActionResult>;
  savePlatform(patch: Partial<PlatformSettings>): Promise<ActionResult>;
  savePlans(plans: Plan[]): Promise<ActionResult>;
  saveApiConnections(list: ApiConnection[]): Promise<ActionResult>;
  saveAgents(agents: Agent[]): Promise<ActionResult>;
  saveNotifications(patch: Partial<NotificationPrefs>): Promise<ActionResult>;
  /* misc */
  exportAll(): string;
  resetDemoData(): Promise<ActionResult>;
  adminUsers(): Profile[];
}

const Ctx = createContext<StoreCtx | null>(null);

function loadLocal(): AppData {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppData;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.projects)) return parsed;
    }
  } catch {
    /* fall through to seed */
  }
  const seeded = seedAppData();
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(seeded));
  } catch {
    /* storage may be unavailable */
  }
  return seeded;
}

function dbId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const errText = (e: unknown): string =>
  e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [data, setData] = useState<AppData>(() => loadLocal());
  const [warnings, setWarnings] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const loadToken = useRef(0);

  const mode: StoreMode = supabaseConfigured && user && !user.local ? 'supabase' : 'demo';

  /* --------------------------- persistence --------------------------- */
  useEffect(() => {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(data));
    } catch {
      /* quota — ignore */
    }
  }, [data]);

  /* ---------------------- Supabase load on sign-in ---------------------- */
  useEffect(() => {
    setReady(false);
    if (mode !== 'supabase' || !user || !supabase) {
      setWarnings([]);
      setReady(true);
      return;
    }
    const token = ++loadToken.current;
    (async () => {
      const sb = supabase; // captured: import bindings are not narrowed by CFA
      if (!sb) return;
      const warns: string[] = [];
      const next: Partial<AppData> = {};

      const grab = async <T,>(table: string, map: (row: Record<string, unknown>) => T): Promise<T[] | null> => {
        const { data: rows, error } = await sb.from(table).select('*');
        if (error) {
          warns.push(`${table}: ${error.message}`);
          return null;
        }
        return (rows ?? []).map(map);
      };

      const [projects, collections, artworks, watch, reports, convs, msgs, acts, tasks, approvals, memories, logs, usage] =
        await Promise.all([
          grab<NftProject>('nft_projects', (r) => ({
            id: String(r.id),
            userId: String(r.user_id),
            name: String(r.name),
            description: String(r.description ?? ''),
            status: (r.status as NftProject['status']) ?? 'idea',
            tags: (r.tags as string[]) ?? [],
            createdAt: String(r.created_at),
            updatedAt: String(r.updated_at),
          })),
          grab<Collection>('collections', (r) => ({
            id: String(r.id),
            userId: String(r.user_id),
            name: String(r.name),
            description: String(r.description ?? ''),
            theme: String(r.theme ?? ''),
            coverUrl: (r.cover_url as string) ?? undefined,
            createdAt: String(r.created_at),
            updatedAt: String(r.updated_at),
          })),
          grab<Artwork>('artworks', (r) => ({
            id: String(r.id),
            userId: String(r.user_id),
            collectionId: (r.collection_id as string) ?? null,
            title: String(r.title),
            description: String(r.description ?? ''),
            imageUrl: String(r.image_url ?? ''),
            prompt: (r.prompt as string) ?? undefined,
            style: (r.style as string) ?? undefined,
            traits: (r.traits as Artwork['traits']) ?? [],
            aiGenerated: Boolean(r.ai_generated),
            createdAt: String(r.created_at),
            updatedAt: String(r.updated_at),
          })),
          grab<WatchItem>('watchlists', (r) => ({
            id: String(r.id),
            userId: String(r.user_id),
            slug: String(r.slug),
            name: String(r.name),
            category: String(r.category ?? 'Other'),
            notes: String(r.notes ?? ''),
            source: String(r.source ?? 'Unknown'),
            addedAt: String(r.added_at ?? r.created_at),
          })),
          grab<ResearchReport>('research_reports', (r) => ({
            id: String(r.id),
            userId: String(r.user_id),
            title: String(r.title),
            collection: (r.collection as string) ?? undefined,
            summary: String(r.summary ?? ''),
            content: String(r.content ?? ''),
            sources: (r.sources as string[]) ?? [],
            limitations: (r.limitations as string[]) ?? [],
            createdAt: String(r.created_at),
          })),
          grab<Conversation>('conversations', (r) => ({
            id: String(r.id),
            userId: String(r.user_id),
            title: String(r.title),
            category: (r.category as Conversation['category']) ?? 'education',
            createdAt: String(r.created_at),
            updatedAt: String(r.updated_at),
          })),
          grab<ChatMessage>('messages', (r) => ({
            id: String(r.id),
            conversationId: String(r.conversation_id),
            userId: String(r.user_id),
            role: (r.role as ChatMessage['role']) ?? 'user',
            content: String(r.content ?? ''),
            demo: Boolean(r.is_demo),
            createdAt: String(r.created_at),
          })),
          grab<Activity>('activity_logs', (r) => ({
            id: String(r.id),
            userId: (r.user_id as string) ?? null,
            action: String(r.action),
            detail: String(r.detail ?? ''),
            kind: (r.kind as ActivityKind) ?? 'info',
            at: String(r.created_at),
          })),
          grab<AgentTask>('agent_tasks', (r) => ({
            id: String(r.id),
            userId: String(r.user_id),
            title: String(r.title),
            objective: String(r.objective ?? ''),
            agent: (r.agent as AgentTask['agent']) ?? 'research',
            priority: (r.priority as AgentTask['priority']) ?? 'medium',
            deadline: (r.deadline as string) ?? undefined,
            status: (r.status as TaskStatus) ?? 'pending',
            progress: Number(r.progress ?? 0),
            result: (r.result as string) ?? undefined,
            simulated: Boolean(r.simulated),
            error: (r.error as string) ?? undefined,
            createdAt: String(r.created_at),
            updatedAt: String(r.updated_at),
            startedAt: (r.started_at as string) ?? undefined,
            finishedAt: (r.finished_at as string) ?? undefined,
          })),
          grab<Approval>('agent_approvals', (r) => ({
            id: String(r.id),
            userId: String(r.user_id),
            taskId: (r.task_id as string) ?? undefined,
            type: (r.type as Approval['type']) ?? 'publish',
            title: String(r.title),
            detail: String(r.detail ?? ''),
            status: (r.status as Approval['status']) ?? 'pending',
            createdAt: String(r.created_at),
            resolvedAt: (r.resolved_at as string) ?? undefined,
          })),
          grab<MemoryItem>('agent_memories', (r) => ({
            id: String(r.id),
            userId: String(r.user_id),
            kind: (r.kind as MemoryItem['kind']) ?? 'preference',
            label: String(r.label),
            content: String(r.content ?? ''),
            createdAt: String(r.created_at),
          })),
          grab<AgentLog>('agent_logs', (r) => ({
            id: String(r.id),
            userId: String(r.user_id),
            taskId: (r.task_id as string) ?? undefined,
            agent: (r.agent as AgentLog['agent']) ?? 'research',
            action: String(r.action),
            startedAt: String(r.started_at),
            finishedAt: (r.finished_at as string) ?? undefined,
            apiUsage: Number(r.api_usage ?? 0),
            error: (r.error as string) ?? undefined,
            approval: (r.approval as AgentLog['approval']) ?? 'not_required',
          })),
          grab<UsageRow>('api_usage', (r) => ({
            date: String(r.date),
            feature: String(r.feature),
            requests: Number(r.requests ?? 0),
          })),
        ]);

      // platform_settings (key/value jsonb) — admin-managed config
      const { data: settingRows, error: setErr } = await sb.from('platform_settings').select('key, value');
      if (setErr) warns.push(`platform_settings: ${setErr.message}`);

      if (token !== loadToken.current) return; // superseded

      if (projects) next.projects = projects;
      if (collections) next.collections = collections;
      if (artworks) next.artworks = artworks;
      if (watch) next.watchlist = watch;
      if (reports) next.reports = reports;
      if (convs) next.conversations = convs;
      if (msgs) next.messages = msgs;
      if (acts) next.activities = acts;
      if (tasks) next.tasks = tasks;
      if (approvals) next.approvals = approvals;
      if (memories) next.memories = memories;
      if (logs) next.agentLogs = logs;
      if (usage && usage.length) next.usage = usage;

      if (settingRows && token === loadToken.current) {
        const map = new Map(settingRows.map((r) => [String(r.key), r.value]));
        if (map.get('ai')) next.aiSettings = { ...data.aiSettings, ...(map.get('ai') as AiSettings) };
        if (map.get('plans')) next.plans = map.get('plans') as Plan[];
        if (map.get('platform')) next.platform = { ...data.platform, ...(map.get('platform') as PlatformSettings) };
        if (map.get('notifications')) next.notifications = map.get('notifications') as NotificationPrefs;
        if (map.get('api_connections')) next.apiConnections = map.get('api_connections') as ApiConnection[];
        if (map.get('agents')) next.agents = map.get('agents') as Agent[];
      }

      if (warns.length) {
        warns.push('Showing locally cached data where tables were unreachable. Apply nft-ai-agent/supabase/schema.sql to fix.');
      }
      setWarnings(warns);
      setData((d) => ({ ...d, ...next }));
      setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, user?.id]);

  /* --------------------------- helpers --------------------------- */

  const persistSetting = useCallback(async (key: string, value: unknown): Promise<ActionResult> => {
    if (mode !== 'supabase' || !supabase) return { ok: true };
    const { error } = await supabase
      .from('platform_settings')
      .upsert({ key, value, updated_at: nowIso(), updated_by: user?.id ?? null }, { onConflict: 'key' });
    if (error) return { ok: false, error: `Saving ${key} failed: ${error.message}` };
    return { ok: true };
  }, [mode, user?.id]);

  const mutate = useCallback(
    async (opts: {
      db?: () => PromiseLike<{ error: { message: string } | null }>;
      local: (draft: AppData) => AppData;
      failMessage?: string;
    }): Promise<ActionResult> => {
      if (mode === 'supabase' && opts.db) {
        try {
          const { error } = await opts.db();
          if (error) return { ok: false, error: `${opts.failMessage ?? 'Save'} failed: ${error.message}` };
        } catch (e) {
          return { ok: false, error: `${opts.failMessage ?? 'Save'} failed: ${errText(e)}` };
        }
      }
      setData((d) => opts.local(d));
      return { ok: true };
    },
    [mode],
  );

  const log = useCallback(
    (action: string, detail: string, kind: ActivityKind = 'info') => {
      const row: Activity = { id: uid('act'), userId: user?.id ?? null, action, detail, kind, at: nowIso() };
      setData((d) => ({ ...d, activities: [row, ...d.activities].slice(0, 300) }));
      if (mode === 'supabase' && supabase && user) {
        supabase
          .from('activity_logs')
          .insert({ id: row.id, user_id: user.id, action, detail, kind })
          .then(({ error }) => {
            if (error) console.warn('activity_logs insert failed:', error.message);
          });
      }
    },
    [mode, user?.id],
  );

  /* ----------------------------- projects ----------------------------- */
  const saveProject = useCallback<StoreCtx['saveProject']>(async (input) => {
    const id = input.id ?? uid('proj');
    const ts = nowIso();
    const userId = user?.id ?? 'local';
    const row: NftProject = {
      id,
      userId,
      name: input.name.trim(),
      description: input.description?.trim() ?? '',
      status: input.status ?? 'idea',
      tags: input.tags ?? [],
      createdAt: input.createdAt ?? ts,
      updatedAt: ts,
    };
    if (!row.name) return { ok: false, error: 'Project name is required.' };
    const res = await mutate({
      failMessage: 'Project save',
      db: async () => {
        const payload = {
          id,
          user_id: userId,
          name: row.name,
          description: row.description,
          status: row.status,
          tags: row.tags,
          created_at: row.createdAt,
          updated_at: ts,
        };
        return input.id
          ? supabase!.from('nft_projects').update(payload).eq('id', id)
          : supabase!.from('nft_projects').insert(payload);
      },
      local: (d) => {
        const exists = d.projects.some((p) => p.id === id);
        return {
          ...d,
          projects: exists ? d.projects.map((p) => (p.id === id ? row : p)) : [row, ...d.projects],
        };
      },
    });
    if (res.ok) log('Project saved', row.name, 'success');
    return res;
  }, [mutate, log, user?.id]);

  const removeProject = useCallback<StoreCtx['removeProject']>(
    async (id) =>
      mutate({
        failMessage: 'Project delete',
        db: () => supabase!.from('nft_projects').delete().eq('id', id),
        local: (d) => ({ ...d, projects: d.projects.filter((p) => p.id !== id) }),
      }),
    [mutate],
  );

  /* --------------------------- collections --------------------------- */
  const saveCollection = useCallback<StoreCtx['saveCollection']>(async (input) => {
    const id = input.id ?? uid('col');
    const ts = nowIso();
    const userId = user?.id ?? 'local';
    const row: Collection = {
      id,
      userId,
      name: input.name.trim(),
      description: input.description?.trim() ?? '',
      theme: input.theme?.trim() ?? '',
      coverUrl: input.coverUrl,
      createdAt: input.createdAt ?? ts,
      updatedAt: ts,
    };
    if (!row.name) return { ok: false, error: 'Collection name is required.' };
    const res = await mutate({
      failMessage: 'Collection save',
      db: async () => {
        const payload = {
          id,
          user_id: userId,
          name: row.name,
          description: row.description,
          theme: row.theme,
          cover_url: row.coverUrl ?? null,
          created_at: row.createdAt,
          updated_at: ts,
        };
        return input.id
          ? supabase!.from('collections').update(payload).eq('id', id)
          : supabase!.from('collections').insert(payload);
      },
      local: (d) => {
        const exists = d.collections.some((c) => c.id === id);
        return {
          ...d,
          collections: exists ? d.collections.map((c) => (c.id === id ? row : c)) : [row, ...d.collections],
        };
      },
    });
    if (res.ok) log('Collection saved', row.name, 'success');
    return res;
  }, [mutate, log, user?.id]);

  const removeCollection = useCallback<StoreCtx['removeCollection']>(
    async (id) =>
      mutate({
        failMessage: 'Collection delete',
        db: () => supabase!.from('collections').delete().eq('id', id),
        local: (d) => ({
          ...d,
          collections: d.collections.filter((c) => c.id !== id),
          artworks: d.artworks.map((a) => (a.collectionId === id ? { ...a, collectionId: null } : a)),
        }),
      }),
    [mutate],
  );

  /* ----------------------------- artworks ----------------------------- */
  const saveArtwork = useCallback<StoreCtx['saveArtwork']>(async (input) => {
    const id = input.id ?? uid('art');
    const ts = nowIso();
    const userId = user?.id ?? 'local';
    const row: Artwork = {
      id,
      userId,
      collectionId: input.collectionId ?? null,
      title: input.title.trim(),
      description: input.description?.trim() ?? '',
      imageUrl: input.imageUrl,
      prompt: input.prompt,
      style: input.style,
      traits: input.traits ?? [],
      aiGenerated: input.aiGenerated ?? false,
      createdAt: input.createdAt ?? ts,
      updatedAt: ts,
    };
    if (!row.title) return { ok: false, error: 'Artwork title is required.' };
    if (!row.imageUrl) return { ok: false, error: 'Artwork image is required (upload or generate a preview first).' };
    if (row.imageUrl.length > 3_500_000) {
      return { ok: false, error: 'Image is too large for storage. Use an image under ~2 MB or a storage URL.' };
    }
    const res = await mutate({
      failMessage: 'Artwork save',
      db: async () => {
        const payload = {
          id,
          user_id: userId,
          collection_id: row.collectionId,
          title: row.title,
          description: row.description,
          image_url: row.imageUrl,
          prompt: row.prompt ?? null,
          style: row.style ?? null,
          traits: row.traits,
          ai_generated: row.aiGenerated,
          created_at: row.createdAt,
          updated_at: ts,
        };
        return input.id
          ? supabase!.from('artworks').update(payload).eq('id', id)
          : supabase!.from('artworks').insert(payload);
      },
      local: (d) => {
        const exists = d.artworks.some((a) => a.id === id);
        return {
          ...d,
          artworks: exists ? d.artworks.map((a) => (a.id === id ? row : a)) : [row, ...d.artworks],
        };
      },
    });
    if (res.ok) log('Artwork saved', row.title, 'success');
    return res;
  }, [mutate, log, user?.id]);

  const removeArtwork = useCallback<StoreCtx['removeArtwork']>(
    async (id) =>
      mutate({
        failMessage: 'Artwork delete',
        db: () => supabase!.from('artworks').delete().eq('id', id),
        local: (d) => ({ ...d, artworks: d.artworks.filter((a) => a.id !== id) }),
      }),
    [mutate],
  );

  /* ---------------------------- watchlist ---------------------------- */
  const addWatch = useCallback<StoreCtx['addWatch']>(async (input) => {
    const id = uid('watch');
    const userId = user?.id ?? 'local';
    const row: WatchItem = {
      id,
      userId,
      slug: input.slug,
      name: input.name.trim(),
      category: input.category ?? 'Other',
      notes: input.notes ?? '',
      addedAt: nowIso(),
      source: input.source ?? 'User entry',
    };
    if (!row.name || !row.slug) return { ok: false, error: 'Name and slug are required.' };
    const res = await mutate({
      failMessage: 'Watchlist add',
      db: () =>
        supabase!.from('watchlists').insert({
          id,
          user_id: userId,
          slug: row.slug,
          name: row.name,
          category: row.category,
          notes: row.notes,
          source: row.source,
          added_at: row.addedAt,
        }),
      local: (d) =>
        d.watchlist.some((w) => w.slug === row.slug)
          ? d
          : { ...d, watchlist: [row, ...d.watchlist] },
    });
    if (res.ok && !input.slug) return res;
    if (res.ok) log('Watchlist updated', `Added ${row.name}`, 'success');
    return res;
  }, [mutate, log, user?.id]);

  const updateWatch = useCallback<StoreCtx['updateWatch']>(
    async (id, patch) =>
      mutate({
        failMessage: 'Watchlist update',
        db: () =>
          supabase!
            .from('watchlists')
            .update({ notes: patch.notes, name: patch.name, category: patch.category })
            .eq('id', id),
        local: (d) => ({ ...d, watchlist: d.watchlist.map((w) => (w.id === id ? { ...w, ...patch } : w)) }),
      }),
    [mutate],
  );

  const removeWatch = useCallback<StoreCtx['removeWatch']>(
    async (id) =>
      mutate({
        failMessage: 'Watchlist remove',
        db: () => supabase!.from('watchlists').delete().eq('id', id),
        local: (d) => ({ ...d, watchlist: d.watchlist.filter((w) => w.id !== id) }),
      }),
    [mutate],
  );

  /* ----------------------------- reports ----------------------------- */
  const addReport = useCallback<StoreCtx['addReport']>(async (input) => {
    const id = uid('rep');
    const userId = user?.id ?? 'local';
    const row: ResearchReport = { ...input, id, userId, createdAt: nowIso() };
    if (!row.title.trim()) return { ok: false, error: 'Report title is required.' };
    const res = await mutate({
      failMessage: 'Report save',
      db: () =>
        supabase!.from('research_reports').insert({
          id,
          user_id: userId,
          title: row.title,
          collection: row.collection ?? null,
          summary: row.summary,
          content: row.content,
          sources: row.sources,
          limitations: row.limitations,
          created_at: row.createdAt,
        }),
      local: (d) => ({ ...d, reports: [row, ...d.reports] }),
    });
    if (res.ok) log('Report generated', row.title, 'success');
    return res;
  }, [mutate, log, user?.id]);

  const removeReport = useCallback<StoreCtx['removeReport']>(
    async (id) =>
      mutate({
        failMessage: 'Report delete',
        db: () => supabase!.from('research_reports').delete().eq('id', id),
        local: (d) => ({ ...d, reports: d.reports.filter((r) => r.id !== id) }),
      }),
    [mutate],
  );

  /* ------------------------------- chat ------------------------------- */
  const createConversation = useCallback<StoreCtx['createConversation']>(
    async (title, category) => {
      const id = uid('conv');
      const userId = user?.id ?? 'local';
      const ts = nowIso();
      const row: Conversation = { id, userId, title: title.trim() || 'New conversation', category, createdAt: ts, updatedAt: ts };
      const res = await mutate({
        failMessage: 'Conversation create',
        db: () =>
          supabase!.from('conversations').insert({
            id,
            user_id: userId,
            title: row.title,
            category,
            created_at: ts,
            updated_at: ts,
          }),
        local: (d) => ({ ...d, conversations: [row, ...d.conversations] }),
      });
      return res.ok ? row : null;
    },
    [mutate, user?.id],
  );

  const deleteConversation = useCallback<StoreCtx['deleteConversation']>(
    async (id) =>
      mutate({
        failMessage: 'Conversation delete',
        db: async () => {
          await supabase!.from('messages').delete().eq('conversation_id', id);
          return supabase!.from('conversations').delete().eq('id', id);
        },
        local: (d) => ({
          ...d,
          conversations: d.conversations.filter((c) => c.id !== id),
          messages: d.messages.filter((m) => m.conversationId !== id),
        }),
      }),
    [mutate],
  );

  const clearConversation = useCallback<StoreCtx['clearConversation']>(
    async (id) =>
      mutate({
        failMessage: 'Clear conversation',
        db: () => supabase!.from('messages').delete().eq('conversation_id', id),
        local: (d) => ({ ...d, messages: d.messages.filter((m) => m.conversationId !== id) }),
      }),
    [mutate],
  );

  const addChatMessage = useCallback<StoreCtx['addChatMessage']>(async (input) => {
    const id = uid('msg');
    const userId = user?.id ?? 'local';
    const ts = nowIso();
    const row: ChatMessage = {
      id,
      conversationId: input.conversationId,
      userId,
      role: input.role,
      content: input.content,
      demo: input.demo,
      createdAt: ts,
    };
    return mutate({
      failMessage: 'Message save',
      db: () =>
        supabase!.from('messages').insert({
          id,
          conversation_id: input.conversationId,
          user_id: userId,
          role: input.role,
          content: input.content,
          is_demo: Boolean(input.demo),
          created_at: ts,
        }),
      local: (d) => ({
        ...d,
        messages: [...d.messages, row],
        conversations: d.conversations.map((c) =>
          c.id === input.conversationId ? { ...c, updatedAt: ts } : c,
        ),
      }),
    });
  }, [mutate, user?.id]);

  /* ------------------------------ agents ------------------------------ */
  const createTask = useCallback<StoreCtx['createTask']>(
    async (input) => {
      const id = uid('task');
      const userId = user?.id ?? 'local';
      const ts = nowIso();
      const row: AgentTask = {
        id,
        userId,
        title: input.title.trim(),
        objective: input.objective.trim(),
        agent: input.agent,
        priority: input.priority,
        deadline: input.deadline || undefined,
        status: 'pending',
        progress: 0,
        simulated: true,
        createdAt: ts,
        updatedAt: ts,
      };
      if (!row.title || !row.objective) return { ok: false, error: 'Title and objective are required.' };
      const res = await mutate({
        failMessage: 'Task create',
        db: () =>
          supabase!.from('agent_tasks').insert({
            id,
            user_id: userId,
            title: row.title,
            objective: row.objective,
            agent: row.agent,
            priority: row.priority,
            deadline: row.deadline ?? null,
            status: 'pending',
            progress: 0,
            simulated: true,
            created_at: ts,
            updated_at: ts,
          }),
        local: (d) => ({ ...d, tasks: [row, ...d.tasks] }),
      });
      if (res.ok) log('Task created', `${row.title} → ${row.agent} agent`, 'info');
      return res;
    },
    [mutate, log, user?.id],
  );

  const updateTask = useCallback<StoreCtx['updateTask']>(
    async (id, patch) => {
      const ts = nowIso();
      return mutate({
        failMessage: 'Task update',
        db: () =>
          supabase!
            .from('agent_tasks')
            .update({
              status: patch.status,
              progress: patch.progress,
              result: patch.result ?? null,
              error: patch.error ?? null,
              started_at: patch.startedAt ?? null,
              finished_at: patch.finishedAt ?? null,
              updated_at: ts,
            })
            .eq('id', id),
        local: (d) => ({
          ...d,
          tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: ts } : t)),
        }),
      });
    },
    [mutate],
  );

  const removeTask = useCallback<StoreCtx['removeTask']>(
    async (id) =>
      mutate({
        failMessage: 'Task delete',
        db: () => supabase!.from('agent_tasks').delete().eq('id', id),
        local: (d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) }),
      }),
    [mutate],
  );

  const resolveApproval = useCallback<StoreCtx['resolveApproval']>(
    async (id, status) => {
      const ts = nowIso();
      return mutate({
        failMessage: 'Approval update',
        db: () =>
          supabase!.from('agent_approvals').update({ status, resolved_at: ts }).eq('id', id),
        local: (d) => ({
          ...d,
          approvals: d.approvals.map((a) => (a.id === id ? { ...a, status, resolvedAt: ts } : a)),
        }),
      });
    },
    [mutate],
  );

  const addMemory = useCallback<StoreCtx['addMemory']>(
    async (input) => {
      const id = uid('mem');
      const userId = user?.id ?? 'local';
      const row: MemoryItem = { id, userId, ...input, createdAt: nowIso() };
      return mutate({
        failMessage: 'Memory save',
        db: () =>
          supabase!.from('agent_memories').insert({
            id,
            user_id: userId,
            kind: row.kind,
            label: row.label,
            content: row.content,
            created_at: row.createdAt,
          }),
        local: (d) => ({ ...d, memories: [row, ...d.memories] }),
      });
    },
    [mutate, user?.id],
  );

  const removeMemory = useCallback<StoreCtx['removeMemory']>(
    async (id) =>
      mutate({
        failMessage: 'Memory delete',
        db: () => supabase!.from('agent_memories').delete().eq('id', id),
        local: (d) => ({ ...d, memories: d.memories.filter((m) => m.id !== id) }),
      }),
    [mutate],
  );

  const addAgentLog = useCallback<StoreCtx['addAgentLog']>(
    async (input) => {
      const id = uid('log');
      const row: AgentLog = { ...input, id };
      return mutate({
        failMessage: 'Log save',
        db: () =>
          supabase!.from('agent_logs').insert({
            id,
            user_id: row.userId,
            task_id: row.taskId ?? null,
            agent: row.agent,
            action: row.action,
            started_at: row.startedAt,
            finished_at: row.finishedAt ?? null,
            api_usage: row.apiUsage,
            error: row.error ?? null,
            approval: row.approval,
          }),
        local: (d) => ({ ...d, agentLogs: [row, ...d.agentLogs].slice(0, 500) }),
      });
    },
    [mutate],
  );

  /* ------------------------------ admin ------------------------------ */
  const setRole = useCallback<StoreCtx['setRole']>(
    async (userId, role) => {
      if (!user || user.role !== 'admin') return { ok: false, error: 'Only administrators can change roles.' };
      if (userId === user.id && role !== 'admin') {
        // Admins may demote themselves only if another admin exists — the SQL
        // RPC enforces this server-side; here we block accidental self-lockout.
        const others = data.localUsers.filter((u) => u.role === 'admin' && u.id !== user.id);
        if (mode === 'demo' && others.length === 0) {
          return { ok: false, error: 'Cannot remove the last admin. Promote another admin first.' };
        }
      }
      if (mode === 'supabase') {
        const { error } = await supabase!.rpc('admin_set_role', { target_user: userId, new_role: role });
        if (error) return { ok: false, error: `Role change failed: ${error.message}` };
        setData((d) => ({ ...d, localUsers: d.localUsers.map((u) => (u.id === userId ? { ...u, role } : u)) }));
        log('Role changed', `${userId} → ${role}`, 'warn');
        return { ok: true, info: 'Role updated (server-verified).' };
      }
      setData((d) => ({ ...d, localUsers: d.localUsers.map((u) => (u.id === userId ? { ...u, role } : u)) }));
      log('Role changed', `${userId} → ${role}`, 'warn');
      return { ok: true, info: 'Role updated in local demo storage.' };
    },
    [user, data.localUsers, mode, log],
  );

  const setUserStatus = useCallback<StoreCtx['setUserStatus']>(
    async (userId, status) => {
      if (!user || user.role !== 'admin') return { ok: false, error: 'Only administrators can change account status.' };
      if (userId === user.id && status === 'suspended') {
        return { ok: false, error: 'You cannot suspend your own account.' };
      }
      if (mode === 'supabase') {
        const { error } = await supabase!.rpc('admin_set_status', { target_user: userId, new_status: status });
        if (error) return { ok: false, error: `Status change failed: ${error.message}` };
        setData((d) => ({ ...d, localUsers: d.localUsers.map((u) => (u.id === userId ? { ...u, status } : u)) }));
        log('Account status changed', `${userId} → ${status}`, 'warn');
        return { ok: true, info: 'Account status updated.' };
      }
      setData((d) => ({ ...d, localUsers: d.localUsers.map((u) => (u.id === userId ? { ...u, status } : u)) }));
      log('Account status changed', `${userId} → ${status}`, 'warn');
      return { ok: true, info: 'Account status updated (local demo storage).' };
    },
    [user, mode, log],
  );

  const saveAiSettings = useCallback<StoreCtx['saveAiSettings']>(
    async (patch) => {
      if (user?.role !== 'admin') return { ok: false, error: 'Only administrators can change AI settings.' };
      setData((d) => ({ ...d, aiSettings: { ...d.aiSettings, ...patch } }));
      const res = await persistSetting('ai', { ...data.aiSettings, ...patch });
      if (res.ok) log('AI settings updated', Object.keys(patch).join(', '), 'info');
      return res;
    },
    [user?.role, data.aiSettings, persistSetting, log],
  );

  const savePlatform = useCallback<StoreCtx['savePlatform']>(
    async (patch) => {
      if (user?.role !== 'admin') return { ok: false, error: 'Only administrators can change website settings.' };
      setData((d) => ({ ...d, platform: { ...d.platform, ...patch } }));
      const res = await persistSetting('platform', { ...dPlatform(data.platform), ...patch });
      if (res.ok) log('Website settings updated', Object.keys(patch).join(', '), 'info');
      return res;
    },
    [user?.role, data.platform, persistSetting, log],
  );

  const savePlans = useCallback<StoreCtx['savePlans']>(
    async (plans) => {
      if (user?.role !== 'admin') return { ok: false, error: 'Only administrators can change plans.' };
      setData((d) => ({ ...d, plans }));
      const res = await persistSetting('plans', plans);
      if (res.ok) log('Plans updated', plans.map((p) => p.id).join(', '), 'info');
      return res;
    },
    [user?.role, persistSetting, log],
  );

  const saveApiConnections = useCallback<StoreCtx['saveApiConnections']>(
    async (list) => {
      if (user?.role !== 'admin') return { ok: false, error: 'Only administrators can change API connections.' };
      setData((d) => ({ ...d, apiConnections: list }));
      const res = await persistSetting('api_connections', list);
      if (res.ok) log('API connections updated', list.map((a) => a.id).join(', '), 'info');
      return res;
    },
    [user?.role, persistSetting, log],
  );

  const saveAgents = useCallback<StoreCtx['saveAgents']>(
    async (agents) => {
      if (user?.role !== 'admin') return { ok: false, error: 'Only administrators can change agent configuration.' };
      setData((d) => ({ ...d, agents }));
      const res = await persistSetting('agents', agents);
      if (res.ok) log('Agent configuration updated', agents.filter((a) => !a.enabled).map((a) => a.key).join(',') || 'all enabled', 'info');
      return res;
    },
    [user?.role, persistSetting, log],
  );

  const saveNotifications = useCallback<StoreCtx['saveNotifications']>(async (patch) => {
    setData((d) => ({ ...d, notifications: { ...d.notifications, ...patch } }));
    const res = await persistSetting('notifications', { ...data.notifications, ...patch });
    return res;
  }, [data.notifications, persistSetting]);

  /* ------------------------------ misc ------------------------------ */
  const exportAll = useCallback(() => JSON.stringify(data, null, 2), [data]);

  const resetDemoData = useCallback<StoreCtx['resetDemoData']>(async () => {
    const fresh = seedAppData();
    if (mode === 'supabase') {
      return {
        ok: false,
        error: 'Reset is only available in local demo mode. In Supabase mode delete your own rows from the app UI (RLS keeps data scoped to you).',
      };
    }
    setData(fresh);
    log('Demo data reset', 'Local workspace re-seeded with synthetic demo data', 'warn');
    return { ok: true, info: 'Local demo data re-seeded.' };
  }, [mode, log]);

  const adminUsers = useCallback<StoreCtx['adminUsers']>(() => data.localUsers, [data.localUsers]);

  const value = useMemo<StoreCtx>(
    () => ({
      data,
      mode,
      warnings,
      ready,
      saveProject,
      removeProject,
      saveCollection,
      removeCollection,
      saveArtwork,
      removeArtwork,
      addWatch,
      updateWatch,
      removeWatch,
      addReport,
      removeReport,
      createConversation,
      deleteConversation,
      clearConversation,
      addChatMessage,
      log,
      createTask,
      updateTask,
      removeTask,
      resolveApproval,
      addMemory,
      removeMemory,
      addAgentLog,
      setRole,
      setUserStatus,
      saveAiSettings,
      savePlatform,
      savePlans,
      saveApiConnections,
      saveAgents,
      saveNotifications,
      exportAll,
      resetDemoData,
      adminUsers,
    }),
    [
      data, mode, warnings, ready,
      saveProject, removeProject, saveCollection, removeCollection, saveArtwork, removeArtwork,
      addWatch, updateWatch, removeWatch, addReport, removeReport,
      createConversation, deleteConversation, clearConversation, addChatMessage, log,
      createTask, updateTask, removeTask, resolveApproval, addMemory, removeMemory, addAgentLog,
      setRole, setUserStatus, saveAiSettings, savePlatform, savePlans, saveApiConnections,
      saveAgents, saveNotifications, exportAll, resetDemoData, adminUsers,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function dPlatform(p: PlatformSettings): PlatformSettings {
  return p;
}

export function useApp(): StoreCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
