// NFT AI AGENT — shared domain types.

export type Role = 'admin' | 'user';

export interface Profile {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  status: 'active' | 'suspended';
  avatarUrl?: string;
  bio?: string;
  createdAt: string;
  lastActiveAt?: string;
  /** True for accounts that live only in this browser (no backend). */
  local?: boolean;
}

export type ChatCategory =
  | 'education'
  | 'market'
  | 'ideas'
  | 'art'
  | 'blockchain';

export const CHAT_CATEGORIES: { key: ChatCategory; label: string; icon: string; blurb: string }[] = [
  { key: 'education', label: 'NFT Education', icon: '🎓', blurb: 'Learn how NFTs, minting and royalties work' },
  { key: 'market', label: 'NFT Market Research', icon: '📊', blurb: 'Understand market structure and data sources' },
  { key: 'ideas', label: 'NFT Collection Ideas', icon: '💡', blurb: 'Brainstorm original collection concepts' },
  { key: 'art', label: 'NFT Art Creation', icon: '🎨', blurb: 'Prompts, styles and trait design help' },
  { key: 'blockchain', label: 'Blockchain Research', icon: '⛓️', blurb: 'Chains, contracts and public data explained' },
];

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  category: ChatCategory;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  /** True when the reply was produced locally without any AI API. */
  demo?: boolean;
  createdAt: string;
}

export type ProjectStatus = 'idea' | 'draft' | 'in_progress' | 'complete';

export interface NftProject {
  id: string;
  userId: string;
  name: string;
  description: string;
  status: ProjectStatus;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Collection {
  id: string;
  userId: string;
  name: string;
  description: string;
  theme: string;
  coverUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Trait {
  category: string;
  name: string;
  value: string;
}

export interface Artwork {
  id: string;
  userId: string;
  collectionId: string | null;
  title: string;
  description: string;
  /** data: URL for local uploads / generated previews, or an HTTPS storage URL. */
  imageUrl: string;
  prompt?: string;
  style?: string;
  traits: Trait[];
  aiGenerated: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WatchItem {
  id: string;
  userId: string;
  slug: string;
  name: string;
  category: string;
  notes: string;
  addedAt: string;
  /** Human-readable provenance, e.g. "Demo dataset (synthetic)". */
  source: string;
}

export interface ResearchReport {
  id: string;
  userId: string;
  title: string;
  collection?: string;
  summary: string;
  /** Markdown body. */
  content: string;
  sources: string[];
  limitations: string[];
  createdAt: string;
}

export type ActivityKind = 'info' | 'success' | 'warn' | 'error';

export interface Activity {
  id: string;
  userId: string | null;
  action: string;
  detail: string;
  kind: ActivityKind;
  at: string;
}

/* ----------------------------- Agent automation ---------------------------- */

export type AgentKey =
  | 'research'
  | 'market'
  | 'artwork'
  | 'collection'
  | 'report'
  | 'verification';

export interface Agent {
  key: AgentKey;
  name: string;
  icon: string;
  responsibility: string;
  enabled: boolean;
  status: 'idle' | 'running' | 'paused';
  lastRunAt: string | null;
}

export type TaskStatus = 'pending' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled';

export interface AgentTask {
  id: string;
  userId: string;
  title: string;
  objective: string;
  agent: AgentKey;
  priority: 'low' | 'medium' | 'high';
  deadline?: string;
  status: TaskStatus;
  progress: number;
  result?: string;
  /** True = produced by local simulation, never by a real scheduled backend job. */
  simulated: boolean;
  error?: string;
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  finishedAt?: string;
}

export type ApprovalType = 'publish' | 'spend' | 'subscription' | 'external' | 'irreversible';

export interface Approval {
  id: string;
  userId: string;
  taskId?: string;
  type: ApprovalType;
  title: string;
  detail: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  resolvedAt?: string;
}

export interface MemoryItem {
  id: string;
  userId: string;
  kind: 'preference' | 'research' | 'project' | 'history';
  label: string;
  content: string;
  createdAt: string;
}

export interface AgentLog {
  id: string;
  userId: string;
  taskId?: string;
  agent: AgentKey;
  action: string;
  startedAt: string;
  finishedAt?: string;
  apiUsage: number;
  error?: string;
  approval: 'not_required' | 'pending' | 'approved' | 'rejected';
}

/* -------------------------------- Admin ---------------------------------- */

export interface AiSettings {
  provider: string;
  model: string;
  features: Record<string, boolean>;
  dailyRequestLimit: number;
  perUserDailyLimit: number;
  maxResponseLength: number;
  temperature: number;
}

export type ApiKind = 'ai' | 'market' | 'image' | 'chain';

export interface ApiConnection {
  id: string;
  kind: ApiKind;
  label: string;
  envVar: string;
  /** Where the secret must live — server side only. */
  secretLocation: string;
  configured: boolean;
  status: 'unknown' | 'ok' | 'error' | 'missing';
  lastCheckedAt?: string;
  note: string;
}

export interface Plan {
  id: 'free' | 'basic' | 'pro' | 'enterprise';
  name: string;
  priceLabel: string;
  description: string;
  active: boolean;
  features: string[];
  aiRequestsPerDay: number;
  artworksPerDay: number;
}

export interface PlatformSettings {
  siteName: string;
  tagline: string;
  homepageHero: string;
  announcement: string;
  contactEmail: string;
  supportPhone: string;
  footerText: string;
  language: 'en' | 'ar';
  logoUrl: string;
  accentColor: string;
  navVisibility: Record<string, boolean>;
  showDemoBanner: boolean;
}

export interface NotificationPrefs {
  reportReady: boolean;
  announcements: boolean;
  account: boolean;
  savedUpdates: boolean;
  email: boolean;
}

export interface UsageRow {
  date: string; // ISO date (yyyy-mm-dd)
  feature: string;
  requests: number;
}

export interface SystemStatus {
  database: 'unknown' | 'ok' | 'error';
  storage: 'unknown' | 'ok' | 'error';
  edgeFunctions: 'unknown' | 'ok' | 'error';
  message: string;
  checkedAt?: string;
}

/* ----------------------------- Store container ---------------------------- */

export interface AppData {
  version: number;
  projects: NftProject[];
  collections: Collection[];
  artworks: Artwork[];
  watchlist: WatchItem[];
  reports: ResearchReport[];
  conversations: Conversation[];
  messages: ChatMessage[];
  activities: Activity[];
  agents: Agent[];
  tasks: AgentTask[];
  approvals: Approval[];
  memories: MemoryItem[];
  agentLogs: AgentLog[];
  aiSettings: AiSettings;
  apiConnections: ApiConnection[];
  plans: Plan[];
  platform: PlatformSettings;
  notifications: NotificationPrefs;
  usage: UsageRow[];
  /** Extra admin-managed users (demo mode). Supabase mode reads profiles. */
  localUsers: Profile[];
}
