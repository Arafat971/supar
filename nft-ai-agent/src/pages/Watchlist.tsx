// NFT Watchlist — add/remove projects, personal notes, demo history sparkline.

import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../lib/store';
import { DEMO_COLLECTIONS, DEMO_SOURCE, loadSeries } from '../lib/market';
import { Sparkline } from '../components/charts';
import { Badge, Button, Card, DemoBadge, EmptyState, Field, Icon, Input, Modal, SearchInput, SectionHeader, Select, Textarea, cx, useConfirm, useToast } from '../components/ui';
import { downloadCsv } from '../lib/csv';

export default function Watchlist() {
  const { data, addWatch, updateWatch, removeWatch, log } = useApp();
  const toast = useToast();
  const confirm = useConfirm();
  const nav = useNavigate();

  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('all');
  const [adding, setAdding] = useState(false);
  const [aName, setAName] = useState('');
  const [aSlug, setASlug] = useState('');
  const [aCat, setACat] = useState('Other');
  const [aNotes, setANotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [editingNotes, setEditingNotes] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const categories = useMemo(() => ['all', ...new Set(data.watchlist.map((w) => w.category))], [data.watchlist]);

  const list = useMemo(() => {
    let rows = data.watchlist;
    if (cat !== 'all') rows = rows.filter((w) => w.category === cat);
    if (search.trim()) {
      const t = search.trim().toLowerCase();
      rows = rows.filter((w) => w.name.toLowerCase().includes(t) || w.notes.toLowerCase().includes(t) || w.slug.includes(t));
    }
    return [...rows].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  }, [data.watchlist, cat, search]);

  async function add() {
    if (!aName.trim() || !aSlug.trim()) {
      toast('Name and slug are required.', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await addWatch({ slug: aSlug.trim().toLowerCase().replace(/\s+/g, '-'), name: aName.trim(), category: aCat, notes: aNotes, source: 'User entry' });
      if (!res.ok) {
        toast(res.error ?? 'Add failed.', 'error');
        return;
      }
      toast('Added to watchlist.', 'success');
      log('Watchlist updated', `Added ${aName}`, 'success');
      setAdding(false);
      setAName('');
      setASlug('');
      setANotes('');
    } finally {
      setBusy(false);
    }
  }

  function addFromDemo(slug: string) {
    const c = DEMO_COLLECTIONS.find((x) => x.slug === slug);
    if (!c) return;
    void addWatch({ slug: c.slug, name: c.name, category: c.category, notes: '', source: DEMO_SOURCE }).then((res) => {
      if (!res.ok) toast(res.error ?? 'Add failed.', 'error');
      else toast(`${c.name} added.`, 'success');
    });
  }

  async function remove(id: string, name: string) {
    const ok = await confirm({
      title: 'Remove from watchlist?',
      message: `“${name}” will be removed. Your notes for it are deleted too.`,
      confirmLabel: 'Remove',
      danger: true,
    });
    if (!ok) return;
    const res = await removeWatch(id);
    if (!res.ok) toast(res.error ?? 'Remove failed.', 'error');
    else toast('Removed.', 'success');
  }

  async function saveNotes(id: string) {
    const res = await updateWatch(id, { notes: noteDraft });
    if (!res.ok) toast(res.error ?? 'Save failed.', 'error');
    else {
      toast('Notes saved.', 'success');
      setEditingNotes(null);
    }
  }

  const demoToAdd = DEMO_COLLECTIONS.filter((c) => !data.watchlist.some((w) => w.slug === c.slug)).slice(0, 4);

  return (
    <div className="space-y-5">
      <SectionHeader
        title="NFT Watchlist"
        sub="Track projects you care about, keep personal research notes, review available history."
        actions={
          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={() =>
                downloadCsv(
                  'watchlist.csv',
                  ['name', 'slug', 'category', 'source', 'added', 'notes'],
                  list.map((w) => [w.name, w.slug, w.category, w.source, w.addedAt, w.notes]),
                )
              }
              icon={<Icon name="download" size={14} />}
            >
              CSV
            </Button>
            <Button onClick={() => setAdding(true)} icon={<Icon name="plus" size={15} />}>
              Add project
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search watchlist…" className="min-w-[220px] flex-1" />
        <Select value={cat} onChange={(e) => setCat(e.target.value)} className="w-auto" aria-label="Category filter">
          {categories.map((c) => (
            <option key={c} value={c}>
              {c === 'all' ? 'All categories' : c}
            </option>
          ))}
        </Select>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon="⭐"
          title={search || cat !== 'all' ? 'Nothing matches' : 'Your watchlist is empty'}
          desc="Save collections from the Research explorer or add them manually."
          action={
            <div className="flex gap-2">
              <Button onClick={() => nav('/research')}>Open explorer</Button>
              <Button variant="ghost" onClick={() => setAdding(true)}>
                Add manually
              </Button>
            </div>
          }
        />
      ) : (
        <div className="space-y-3">
          {list.map((w) => {
            const demo = DEMO_COLLECTIONS.find((c) => c.slug === w.slug);
            const spark = demo ? loadSeries(demo.slug, '7d').points.map((p) => p.floor) : [];
            const editing = editingNotes === w.id;
            return (
              <Card key={w.id} className="p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-[15px] font-bold text-white">{w.name}</h3>
                      <Badge tone="muted">{w.category}</Badge>
                      <Badge tone={w.source === DEMO_SOURCE ? 'demo' : 'info'}>{w.source}</Badge>
                    </div>
                    <div className="mt-1 text-[11.5px] text-white/40">
                      slug: <span className="font-mono">{w.slug}</span> · added {new Date(w.addedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {spark.length > 1 && (
                      <div className="text-right">
                        <div className="text-[10px] uppercase tracking-wider text-white/35">7d floor (demo)</div>
                        <Sparkline points={spark} />
                      </div>
                    )}
                    <Button size="sm" variant="danger" onClick={() => remove(w.id, w.name)} aria-label={`Remove ${w.name}`}>
                      <Icon name="trash" size={13} />
                    </Button>
                  </div>
                </div>

                <div className="mt-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  {editing ? (
                    <>
                      <Textarea value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} placeholder="Your personal research notes…" className="min-h-[70px] text-[13px]" />
                      <div className="mt-2 flex justify-end gap-2">
                        <Button size="sm" variant="subtle" onClick={() => setEditingNotes(null)}>
                          Cancel
                        </Button>
                        <Button size="sm" onClick={() => saveNotes(w.id)}>
                          Save notes
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <p className={cx('text-[13px] leading-relaxed', w.notes ? 'text-white/65' : 'text-white/35')}>
                        {w.notes || 'No personal notes yet.'}
                      </p>
                      <Button
                        size="sm"
                        variant="subtle"
                        onClick={() => {
                          setEditingNotes(w.id);
                          setNoteDraft(w.notes);
                        }}
                      >
                        <Icon name="edit" size={13} /> {w.notes ? 'Edit notes' : 'Add notes'}
                      </Button>
                    </div>
                  )}
                </div>

                {demo && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11.5px] text-white/40">
                    <DemoBadge label="Demo history" />
                    <span>Historical window available from the synthetic demo series.</span>
                    <Button size="sm" variant="subtle" onClick={() => nav(`/research?collection=${w.slug}`)}>
                      Open research
                    </Button>
                  </div>
                )}
                {!demo && <div className="mt-2.5 text-[11.5px] text-white/40">No historical series available for this entry yet.</div>}
              </Card>
            );
          })}
        </div>
      )}

      {demoToAdd.length > 0 && (
        <Card className="p-4">
          <SectionHeader title="Suggestions from the demo catalog" sub="Fictional collections with synthetic stats" />
          <div className="flex flex-wrap gap-2">
            {demoToAdd.map((c) => (
              <Button key={c.slug} size="sm" variant="ghost" onClick={() => addFromDemo(c.slug)}>
                + {c.name}
              </Button>
            ))}
          </div>
        </Card>
      )}

      {/* Add modal */}
      <Modal open={adding} onClose={() => setAdding(false)} title="Add to watchlist">
        <div className="space-y-4">
          <Field label="Project / collection name">
            <Input value={aName} onChange={(e) => setAName(e.target.value)} placeholder="e.g. Orbital Relays" autoFocus />
          </Field>
          <Field label="Slug" hint="Used to match data sources later, e.g. orbital-relays">
            <Input value={aSlug} onChange={(e) => setASlug(e.target.value)} placeholder="orbital-relays" />
          </Field>
          <Field label="Category">
            <Select value={aCat} onChange={(e) => setACat(e.target.value)}>
              {['Art', 'Gaming', 'Generative', 'Characters', 'Music', 'Sci-Fi', 'Abstract', 'Other'].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Personal notes">
            <Textarea value={aNotes} onChange={(e) => setANotes(e.target.value)} placeholder="Why are you tracking this?" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button onClick={add} loading={busy} disabled={!aName.trim() || !aSlug.trim()}>
              Add to watchlist
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
