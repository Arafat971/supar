// Collection Manager — create/edit/delete collections, covers, artwork
// organization and collection preview.

import React, { useMemo, useRef, useState } from 'react';
import { useApp } from '../lib/store';
import { demoArtworkSvg } from '../lib/demoData';
import { ArtImg } from '../components/ArtImg';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Icon,
  Input,
  Modal,
  SearchInput,
  SectionHeader,
  Textarea,
  cx,
  useConfirm,
  useToast,
} from '../components/ui';
import type { Collection } from '../lib/types';

export default function Collections() {
  const { data, saveCollection, removeCollection, saveArtwork, saveProject, log } = useApp();
  const toast = useToast();
  const confirm = useConfirm();

  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Collection | 'new' | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [theme, setTheme] = useState('');
  const [cover, setCover] = useState('');
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<Collection | null>(null);
  const [assignFor, setAssignFor] = useState<Collection | null>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  const collections = useMemo(() => {
    const t = search.trim().toLowerCase();
    const list = t
      ? data.collections.filter((c) => c.name.toLowerCase().includes(t) || c.theme.toLowerCase().includes(t))
      : data.collections;
    return [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [data.collections, search]);

  function artworksIn(id: string) {
    return data.artworks.filter((a) => a.collectionId === id);
  }

  function openNew() {
    setEditing('new');
    setName('');
    setDescription('');
    setTheme('');
    setCover('');
  }

  function openEdit(c: Collection) {
    setEditing(c);
    setName(c.name);
    setDescription(c.description);
    setTheme(c.theme);
    setCover(c.coverUrl ?? '');
  }

  function onCover(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) {
      toast('Cover must be PNG, JPG or WEBP.', 'error');
      return;
    }
    if (f.size > 1.5 * 1024 * 1024) {
      toast('Cover must be under 1.5 MB.', 'error');
      return;
    }
    const r = new FileReader();
    r.onload = () => setCover(String(r.result));
    r.readAsDataURL(f);
  }

  async function save() {
    if (!name.trim()) {
      toast('Collection name is required.', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await saveCollection({
        id: editing !== 'new' && editing ? editing.id : undefined,
        name,
        description,
        theme,
        coverUrl: cover || undefined,
        createdAt: editing !== 'new' && editing ? editing.createdAt : undefined,
      } as Parameters<typeof saveCollection>[0]);
      if (!res.ok) {
        toast(res.error ?? 'Save failed.', 'error');
        return;
      }
      toast(editing === 'new' ? 'Collection created.' : 'Collection updated.', 'success');
      setEditing(null);
      log('Collection saved', name, 'success');
    } finally {
      setBusy(false);
    }
  }

  async function remove(c: Collection) {
    const ok = await confirm({
      title: 'Delete collection?',
      message: `“${c.name}” will be deleted. Its artworks stay in your gallery but become uncollected.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    const res = await removeCollection(c.id);
    if (!res.ok) toast(res.error ?? 'Delete failed.', 'error');
    else toast('Collection deleted.', 'success');
  }

  async function createDemoCover(c: Collection) {
    const res = await saveCollection({
      id: c.id,
      name: c.name,
      description: c.description,
      theme: c.theme,
      coverUrl: demoArtworkSvg(c.name.length * 7 + 3, c.name, c.theme || 'Cover'),
      createdAt: c.createdAt,
    } as Parameters<typeof saveCollection>[0]);
    if (!res.ok) toast(res.error ?? 'Could not save cover.', 'error');
    else toast('Demo cover created (labelled as demo).', 'success');
  }

  const unassigned = data.artworks.filter((a) => !a.collectionId || (assignFor && a.collectionId !== assignFor.id));

  async function toggleAssign(artId: string, on: boolean) {
    if (!assignFor) return;
    const art = data.artworks.find((a) => a.id === artId);
    if (!art) return;
    const res = await saveArtwork({
      ...art,
      collectionId: on ? assignFor.id : null,
    });
    if (!res.ok) toast(res.error ?? 'Update failed.', 'error');
    else toast(on ? 'Artwork added to collection.' : 'Artwork removed from collection.', 'success');
  }

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Collection Manager"
        sub="Organize artworks into collections with covers, themes and previews."
        actions={
          <Button onClick={openNew} icon={<Icon name="plus" size={15} />}>
            New collection
          </Button>
        }
      />

      <div className="flex flex-wrap gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search collections…" className="min-w-[220px] flex-1" />
      </div>

      {collections.length === 0 ? (
        <EmptyState
          icon="🗂️"
          title={search ? 'No collections match' : 'No collections yet'}
          desc={search ? 'Try a different search.' : 'Create your first collection to start organizing artworks.'}
          action={!search ? <Button onClick={openNew}>Create collection</Button> : undefined}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {collections.map((c) => {
            const arts = artworksIn(c.id);
            const coverUrl = c.coverUrl ?? arts[0]?.imageUrl;
            return (
              <Card key={c.id} hover className="flex flex-col overflow-hidden">
                <div className="relative h-36 overflow-hidden bg-gradient-to-br from-ink-700 to-ink-900">
                  {coverUrl ? (
                    <ArtImg src={coverUrl} alt={`${c.name} cover`} className="h-full w-full object-cover opacity-90" />
                  ) : (
                    <div className="grid h-full place-items-center text-3xl opacity-40">🗂️</div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 to-transparent" />
                  <div className="absolute bottom-2.5 left-3.5 right-3.5">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate font-display text-[15px] font-bold text-white">{c.name}</h3>
                      {c.theme && <Badge tone="info">{c.theme}</Badge>}
                    </div>
                    <div className="text-[11.5px] text-white/55">{arts.length} artwork{arts.length === 1 ? '' : 's'}</div>
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-3.5">
                  <p className="line-clamp-2 flex-1 text-[12.5px] leading-relaxed text-white/50">{c.description || 'No description.'}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Button size="sm" variant="ghost" onClick={() => setViewing(c)}>
                      Preview
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => openEdit(c)}>
                      <Icon name="edit" size={13} /> Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setAssignFor(c)}>
                      Organize
                    </Button>
                    {!c.coverUrl && (
                      <Button size="sm" variant="subtle" onClick={() => createDemoCover(c)}>
                        Demo cover
                      </Button>
                    )}
                    <Button size="sm" variant="danger" className="ml-auto" onClick={() => remove(c)} aria-label="Delete collection">
                      <Icon name="trash" size={13} />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Projects quick list */}
      <Card className="p-4 sm:p-5">
        <SectionHeader
          title="NFT projects"
          sub="High-level project records connected to your workspace"
          actions={
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                void saveProject({ name: `Project ${data.projects.length + 1}`, description: 'Created from Collection Manager', status: 'idea', tags: [] }).then((r) => {
                  if (r.ok) toast('Project created.', 'success');
                  else toast(r.error ?? 'Failed.', 'error');
                });
              }}
              icon={<Icon name="plus" size={13} />}
            >
              Add project
            </Button>
          }
        />
        {data.projects.length === 0 ? (
          <p className="py-4 text-center text-[13px] text-white/40">No projects yet.</p>
        ) : (
          <div className="space-y-2">
            {data.projects.map((p) => (
              <div key={p.id} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
                <span
                  className={cx(
                    'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase',
                    p.status === 'complete'
                      ? 'bg-emerald-400/15 text-emerald-300'
                      : p.status === 'in_progress'
                        ? 'bg-sky-400/15 text-sky-300'
                        : 'bg-white/10 text-white/55',
                  )}
                >
                  {p.status.replace('_', ' ')}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-semibold text-white">{p.name}</div>
                  <div className="truncate text-[11.5px] text-white/40">{p.description || 'No description'}</div>
                </div>
                <span className="hidden text-[11px] text-white/35 sm:block">{new Date(p.updatedAt).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Create/edit modal */}
      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'New collection' : 'Edit collection'}>
        <div className="space-y-4">
          <Field label="Collection name">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Neon Glyphs" autoFocus />
          </Field>
          <Field label="Description">
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What defines this collection?" />
          </Field>
          <Field label="Theme">
            <Input value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="Abstract, Pixel Art, Characters…" />
          </Field>
          <Field label="Cover image" hint="PNG/JPG/WEBP up to 1.5 MB. Stored inline in demo mode.">
            <div className="flex items-center gap-3">
              <input ref={coverRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={onCover} className="hidden" id="cover-file" />
              <Button variant="ghost" size="sm" onClick={() => coverRef.current?.click()}>
                Choose file
              </Button>
              {cover && <img src={cover} alt="Cover preview" className="h-12 w-12 rounded-lg object-cover" />}
              {cover && (
                <Button variant="subtle" size="sm" onClick={() => setCover('')}>
                  Remove
                </Button>
              )}
            </div>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={save} loading={busy} disabled={!name.trim()}>
              {editing === 'new' ? 'Create collection' : 'Save changes'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Preview modal */}
      <Modal open={Boolean(viewing)} onClose={() => setViewing(null)} title={viewing?.name ?? 'Collection'} width="max-w-3xl">
        {viewing && (
          <div className="space-y-4">
            {viewing.coverUrl && <img src={viewing.coverUrl} alt="" className="max-h-52 w-full rounded-xl object-cover" />}
            <div className="flex flex-wrap gap-2">
              {viewing.theme && <Badge tone="info">{viewing.theme}</Badge>}
              <Badge tone="muted">{artworksIn(viewing.id).length} artworks</Badge>
              <Badge tone="muted">Updated {new Date(viewing.updatedAt).toLocaleDateString()}</Badge>
            </div>
            <p className="text-sm leading-relaxed text-white/70">{viewing.description || 'No description.'}</p>
            {artworksIn(viewing.id).length === 0 ? (
              <EmptyState icon="🖼️" title="No artworks in this collection" desc="Use “Organize” to assign existing artworks." />
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {artworksIn(viewing.id).map((a) => (
                  <div key={a.id} className="overflow-hidden rounded-xl border border-white/10">
                    <ArtImg src={a.imageUrl} alt={a.title} className="aspect-square w-full object-cover" />
                    <div className="truncate px-2 py-1.5 text-[11.5px] font-semibold text-white/80">{a.title}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Organize artworks modal */}
      <Modal open={Boolean(assignFor)} onClose={() => setAssignFor(null)} title={assignFor ? `Organize — ${assignFor.name}` : 'Organize'} width="max-w-2xl">
        {assignFor && (
          <div className="space-y-3">
            <p className="text-[13px] text-white/55">Toggle artworks to include them in this collection.</p>
            <div className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
              {data.artworks.length === 0 && <p className="py-6 text-center text-[13px] text-white/40">No artworks yet — create some in the Creator Studio.</p>}
              {data.artworks.map((a) => {
                const inThis = a.collectionId === assignFor.id;
                return (
                  <div key={a.id} className="flex items-center gap-3 rounded-xl border border-white/[0.06] p-2.5">
                    <ArtImg src={a.imageUrl} alt="" className="h-11 w-11 rounded-lg object-cover" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-semibold text-white">{a.title}</div>
                      <div className="text-[11.5px] text-white/40">
                        {data.collections.find((c) => c.id === a.collectionId)?.name ?? 'Uncollected'}
                      </div>
                    </div>
                    <Button size="sm" variant={inThis ? 'outline' : 'ghost'} onClick={() => toggleAssign(a.id, !inThis)}>
                      {inThis ? 'Remove' : 'Add'}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
