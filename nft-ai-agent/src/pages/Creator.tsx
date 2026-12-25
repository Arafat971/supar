// NFT Creator Studio — generators, artwork upload/preview, trait + rarity
// organizer, metadata export and artwork gallery.

import React, { useMemo, useRef, useState } from 'react';
import { useApp } from '../lib/store';
import {
  ASPECT_RATIOS,
  DEMO_PALETTES,
  DEMO_STYLES,
  TRAIT_CATEGORIES,
  calculateRarity,
  generateArtPrompt,
  generateCollectionName,
  generateDescription,
  generateNftTitle,
  generateTraits,
  type RarityResult,
} from '../lib/generators';
import { demoArtworkSvg } from '../lib/demoData';
import { downloadFile, downloadImageSrc, downloadJson } from '../lib/csv';
import { invokeEdge, supabaseConfigured } from '../lib/supabase';
import { dataUrlToFile, uploadArtwork } from '../lib/storage';
import { ArtImg } from '../components/ArtImg';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Icon,
  InfoNote,
  Input,
  Modal,
  SearchInput,
  SectionHeader,
  Select,
  Tabs,
  Textarea,
  cx,
  useConfirm,
  useToast,
} from '../components/ui';
import type { Artwork, Trait } from '../lib/types';

type StudioTab = 'studio' | 'traits' | 'rarity' | 'metadata' | 'gallery';
type ToolKey = 'name' | 'title' | 'description' | 'prompt' | 'character' | 'background' | 'traits';

const TOOLS: { key: ToolKey; label: string; icon: string }[] = [
  { key: 'name', label: 'Collection name', icon: '🏷️' },
  { key: 'title', label: 'NFT title', icon: '🪪' },
  { key: 'description', label: 'Description', icon: '📝' },
  { key: 'prompt', label: 'Art prompt', icon: '🖌️' },
  { key: 'character', label: 'Character generator', icon: '🧍' },
  { key: 'background', label: 'Background generator', icon: '🌄' },
  { key: 'traits', label: 'Trait set', icon: '🧬' },
];

export default function Creator() {
  const { data, saveArtwork, removeArtwork, saveCollection, log } = useApp();
  const toast = useToast();
  const confirm = useConfirm();

  const [tab, setTab] = useState<StudioTab>('studio');
  const [tool, setTool] = useState<ToolKey>('name');
  const [theme, setTheme] = useState('');
  const [subject, setSubject] = useState('');
  const [output, setOutput] = useState('');
  const [genNote, setGenNote] = useState<string | null>(null);
  const [genLoading, setGenLoading] = useState(false);

  // workspace state
  const [style, setStyle] = useState<string>(DEMO_STYLES[0]);
  const [palette, setPalette] = useState<string>(DEMO_PALETTES[0].name);
  const [ratio, setRatio] = useState<string>(ASPECT_RATIOS[0]);
  const [artTitle, setArtTitle] = useState('');
  const [artDesc, setArtDesc] = useState('');
  const [collectionId, setCollectionId] = useState('');
  const [prompt, setPrompt] = useState('');
  const [traits, setTraits] = useState<Trait[]>([]);
  const [preview, setPreview] = useState<string>('');
  const [isAi, setIsAi] = useState(false);
  const [saving, setSaving] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // gallery
  const [gSearch, setGSearch] = useState('');
  const [gCollection, setGCollection] = useState('all');
  const [previewArt, setPreviewArt] = useState<Artwork | null>(null);
  const [editArt, setEditArt] = useState<Artwork | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');

  // rarity
  const [rarityRows, setRarityRows] = useState<{ category: string; value: string; count: number }[]>([
    { category: 'Background', value: 'Void Black', count: 120 },
    { category: 'Eyes', value: 'Laser Cyan', count: 45 },
    { category: 'Headwear', value: 'Halo Ring', count: 12 },
  ]);
  const [rarityResult, setRarityResult] = useState<RarityResult[] | null>(null);
  const [rarityNote, setRarityNote] = useState('');

  const collections = data.collections;

  /* ----------------------------- generators ----------------------------- */
  function runTool() {
    setGenNote('Local template generator — not an AI model. Use “Generate with AI” for model output when connected.');
    switch (tool) {
      case 'name':
        setOutput(generateCollectionName(theme));
        break;
      case 'title':
        setOutput(generateNftTitle(theme));
        break;
      case 'description':
        setOutput(generateDescription(output || 'Untitled piece', theme));
        break;
      case 'prompt':
        setOutput(generateArtPrompt(style, subject || theme));
        break;
      case 'character':
        setOutput(
          generateArtPrompt(
            style,
            `${['humanoid', 'automaton', 'spirit', 'marine explorer'][Math.floor(Math.random() * 4)]} character, ${theme || 'distinctive silhouette'}, expressive pose`,
          ),
        );
        break;
      case 'background':
        setOutput(
          generateArtPrompt(
            style,
            `environment background only — ${theme || 'abstract scenery'}, no characters, atmospheric depth`,
          ),
        );
        break;
      case 'traits':
        setTraits(generateTraits());
        setOutput(generateTraits().map((t) => `${t.category}: ${t.value}`).join('\n'));
        break;
    }
  }

  async function runAiTool() {
    setGenLoading(true);
    setGenNote(null);
    try {
      const res = await invokeEdge<{ content?: string; error?: string }>('ai-chat', {
        category: 'art',
        messages: [
          {
            role: 'user',
            content: `Generate ${tool === 'name' ? 'a collection name' : tool === 'title' ? 'an NFT title' : tool === 'description' ? 'an NFT description' : tool === 'traits' ? 'a trait sheet (7 categories, 5 values each)' : 'an art prompt'} for theme "${theme || 'unspecified'}" style "${style}".`,
          },
        ],
      });
      if (!res.ok) {
        setGenNote(`AI not available: ${res.error}`);
        toast('AI provider not connected — showing local templates instead.', 'info');
        return;
      }
      setOutput(res.data?.content ?? '');
      setGenNote('Generated by the connected AI provider.');
      log('AI generation used', `${tool} via ai-chat`, 'success');
    } finally {
      setGenLoading(false);
    }
  }

  /* ------------------------------ upload ------------------------------ */
  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    setImgError(null);
    const f = e.target.files?.[0];
    if (!f) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'].includes(f.type)) {
      setImgError('Unsupported file type. Use PNG, JPG, WEBP, GIF or SVG.');
      return;
    }
    if (f.size > 2.5 * 1024 * 1024) {
      setImgError('File too large — maximum 2.5 MB for this preview build.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPreview(String(reader.result));
      setIsAi(false);
    };
    reader.onerror = () => setImgError('Could not read the selected file.');
    reader.readAsDataURL(f);
  }

  function usePlaceholder() {
    setPreview(demoArtworkSvg(Math.floor(Math.random() * 900) + 100, artTitle || 'Demo Piece', style));
    setIsAi(false);
    setGenNote('Demo placeholder created locally and clearly labelled — not AI-generated.');
  }

  async function generateImage() {
    setImgError(null);
    if (!prompt.trim()) {
      setImgError('Write an art prompt first.');
      return;
    }
    setGenLoading(true);
    try {
      const res = await invokeEdge<{ image?: string; error?: string }>('generate-artwork', {
        prompt: `${prompt}, ${palette} palette, ${ratio} aspect ratio`,
        style,
      });
      if (!res.ok) {
        setImgError(
          `Image generation API is not connected (${res.error}). Upload your own artwork or use the demo placeholder — this app never fakes a generated image.`,
        );
        return;
      }
      if (res.data?.image) {
        setPreview(res.data.image);
        setIsAi(true);
        toast('Image generated.', 'success');
      } else {
        setImgError('Image provider returned no image.');
      }
    } finally {
      setGenLoading(false);
    }
  }

  /* ------------------------------ save ------------------------------ */
  async function saveDraft() {
    if (!preview) {
      toast('Add an image first (upload, placeholder, or generation).', 'error');
      return;
    }
    if (!artTitle.trim()) {
      toast('Give the artwork a title.', 'error');
      return;
    }
    setSaving(true);
    try {
      // Live mode: upload the image to Supabase Storage and persist its path
      // (the gallery resolves paths to signed URLs for display). Demo mode
      // keeps the inline data URL as before.
      let imageUrl = preview;
      if (supabaseConfigured && preview.startsWith('data:')) {
        const uploaded = await uploadArtwork(dataUrlToFile(preview, artTitle.trim() || 'artwork'));
        if ('error' in uploaded) {
          toast(uploaded.error, 'error');
          return;
        }
        imageUrl = uploaded.path;
      }
      const res = await saveArtwork({
        title: artTitle.trim(),
        description: artDesc.trim(),
        imageUrl,
        prompt,
        style,
        traits,
        collectionId: collectionId || null,
        aiGenerated: isAi,
      });
      if (!res.ok) {
        toast(res.error ?? 'Save failed.', 'error');
        return;
      }
      toast('Artwork draft saved.', 'success');
      setArtTitle('');
      setArtDesc('');
      setPreview('');
      setTraits([]);
      setPrompt('');
      if (fileRef.current) fileRef.current.value = '';
      log('Artwork draft saved', artTitle, 'success');
    } finally {
      setSaving(false);
    }
  }

  /* ---------------------------- metadata ---------------------------- */
  const metadata = useMemo(() => {
    const col = collections.find((c) => c.id === collectionId);
    return {
      name: artTitle || 'Untitled',
      description: artDesc || '',
      image: preview ? (preview.startsWith('data:') ? 'data:<attached-in-export>' : preview) : '',
      external_url: '',
      attributes: traits.map((t) => ({ trait_type: t.category, value: t.value })),
      collection: col ? { name: col.name, description: col.description, theme: col.theme } : null,
      generator: {
        app: 'NFT AI AGENT',
        style,
        palette,
        aspect_ratio: ratio,
        ai_generated_image: isAi,
        note: 'Metadata generated locally. Verify before any future on-chain use.',
      },
    };
  }, [artTitle, artDesc, preview, traits, collectionId, collections, style, palette, ratio, isAi]);

  /* ---------------------------- gallery ---------------------------- */
  const gallery = useMemo(() => {
    let list = data.artworks;
    if (gCollection !== 'all') list = list.filter((a) => a.collectionId === gCollection);
    if (gSearch.trim()) {
      const t = gSearch.trim().toLowerCase();
      list = list.filter((a) => a.title.toLowerCase().includes(t) || a.description.toLowerCase().includes(t));
    }
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data.artworks, gCollection, gSearch]);

  async function deleteArt(a: Artwork) {
    const ok = await confirm({
      title: 'Delete artwork?',
      message: `“${a.title}” will be permanently removed from your gallery${supabaseConfigured ? ' and storage records' : ''}.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    const res = await removeArtwork(a.id);
    if (!res.ok) toast(res.error ?? 'Delete failed.', 'error');
    else {
      toast('Artwork deleted.', 'success');
      setPreviewArt(null);
    }
  }

  async function saveEdit() {
    if (!editArt) return;
    const res = await saveArtwork({
      id: editArt.id,
      title: editTitle,
      description: editDesc,
      imageUrl: editArt.imageUrl,
      prompt: editArt.prompt,
      style: editArt.style,
      traits: editArt.traits,
      collectionId: editArt.collectionId,
      aiGenerated: editArt.aiGenerated,
      createdAt: editArt.createdAt,
    });
    if (!res.ok) toast(res.error ?? 'Update failed.', 'error');
    else {
      toast('Artwork updated.', 'success');
      setEditArt(null);
    }
  }

  function computeRarity() {
    const invalid = rarityRows.some((r) => !r.value.trim() || r.count < 0);
    if (invalid || rarityRows.length === 0) {
      setRarityResult(null);
      setRarityNote('Enter at least one attribute with a value and a non-negative count.');
      return;
    }
    const res = calculateRarity(rarityRows.map((r) => ({ ...r, name: r.value })));
    setRarityResult(res);
    setRarityNote('');
  }

  const tabs = [
    { key: 'studio', label: 'Studio', icon: '✨' },
    { key: 'traits', label: 'Traits', icon: '🧬' },
    { key: 'rarity', label: 'Rarity organizer', icon: '📊' },
    { key: 'metadata', label: 'Metadata', icon: '📦' },
    { key: 'gallery', label: `Gallery (${data.artworks.length})`, icon: '🖼️' },
  ];

  return (
    <div className="space-y-4">
      <SectionHeader
        title="NFT Creator Studio"
        sub="Generate ideas, upload artwork, organize traits and export metadata — every tool states its source."
        actions={
          <Tabs items={tabs} active={tab} onChange={(k) => setTab(k as StudioTab)} className="border-0 pb-0" />
        }
      />

      {genNote && tab === 'studio' && <InfoNote tone="demo">{genNote}</InfoNote>}

      {tab === 'studio' && (
        <div className="grid gap-4 xl:grid-cols-[250px_1fr_300px]">
          {/* Left: tools */}
          <Card className="h-fit p-3.5 xl:sticky xl:top-24">
            <div className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-white/40">Generators</div>
            <div className="space-y-1">
              {TOOLS.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTool(t.key)}
                  className={cx(
                    'flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold transition-colors',
                    tool === t.key ? 'bg-neon-purple/20 text-white shadow-[inset_0_0_0_1px_rgba(168,85,247,0.4)]' : 'text-white/55 hover:bg-white/[0.05] hover:text-white',
                  )}
                >
                  <span>{t.icon}</span> {t.label}
                </button>
              ))}
            </div>
            <div className="mt-4 space-y-3 border-t border-white/[0.07] pt-3.5">
              <Field label="Theme / subject hints">
                <Input value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="ocean, cyberpunk, forest…" />
              </Field>
              {(tool === 'prompt' || tool === 'character' || tool === 'background') && (
                <Field label="Specific subject">
                  <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="glass lighthouse…" />
                </Field>
              )}
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={runTool} className="flex-1">
                  Generate
                </Button>
                <Button variant="outline" size="sm" onClick={runAiTool} loading={genLoading} className="flex-1">
                  With AI
                </Button>
              </div>
              <p className="text-[11px] leading-relaxed text-white/40">
                “Generate” uses local templates (no AI). “With AI” calls the server function and shows an error if no
                provider is connected.
              </p>
            </div>
          </Card>

          {/* Center: workspace */}
          <div className="space-y-4">
            <Card className="p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-[15px] font-bold text-white">Generator output</h3>
                {output && (
                  <Button variant="subtle" size="sm" onClick={runTool}>
                    ↻ Regenerate
                  </Button>
                )}
              </div>
              <Textarea
                value={output}
                onChange={(e) => setOutput(e.target.value)}
                placeholder="Generated text appears here — you can always edit it before saving."
                className="min-h-[110px] font-mono text-[13px]"
              />
              <div className="mt-2.5 flex flex-wrap gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(output);
                    toast('Copied.', 'success');
                  }}
                  disabled={!output}
                >
                  ⧉ Copy
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!output}
                  onClick={() => {
                    if (tool === 'name') setTheme(output);
                    else if (tool === 'prompt') setPrompt(output);
                    else if (tool === 'description') setArtDesc(output);
                    else if (tool === 'title') setArtTitle(output);
                    else if (tool === 'traits') setTraits(generateTraits());
                    toast('Applied to the workspace.', 'success');
                  }}
                >
                  ↓ Use in workspace
                </Button>
              </div>
            </Card>

            <Card className="p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-[15px] font-bold text-white">Artwork preview</h3>
                <div className="flex flex-wrap gap-2">
                  <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" onChange={onFile} className="hidden" id="art-file" />
                  <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()} icon={<Icon name="image" size={14} />}>
                    Upload
                  </Button>
                  <Button variant="ghost" size="sm" onClick={usePlaceholder}>
                    Demo placeholder
                  </Button>
                  <Button variant="outline" size="sm" onClick={generateImage} loading={genLoading}>
                    Generate image
                  </Button>
                </div>
              </div>
              {imgError && <div className="mb-3"><InfoNote tone="warn">{imgError}</InfoNote></div>}
              <div
                className="relative grid min-h-[260px] place-items-center overflow-hidden rounded-2xl border border-dashed border-white/15 bg-black/40"
                style={{ aspectRatio: ratio.replace(':', '/') }}
              >
                {preview ? (
                  <>
                    <img src={preview} alt={artTitle || 'Artwork preview'} className="max-h-[420px] w-full object-contain" />
                    <div className="absolute bottom-2 left-2 flex gap-1.5">
                      <Badge tone="muted">{style}</Badge>
                      <Badge tone="muted">{ratio}</Badge>
                      {isAi ? <Badge tone="info">AI-generated</Badge> : <Badge tone="demo">Local preview</Badge>}
                    </div>
                    <button
                      onClick={() => {
                        setPreview('');
                        if (fileRef.current) fileRef.current.value = '';
                      }}
                      aria-label="Remove preview"
                      className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-lg bg-black/70 text-white/70 hover:text-white"
                    >
                      ✕
                    </button>
                  </>
                ) : (
                  <div className="px-6 text-center">
                    <div className="mb-2 text-3xl">🖼️</div>
                    <p className="text-[13px] text-white/45">No image yet — upload a file, drop a demo placeholder, or connect the image API.</p>
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Right: settings */}
          <Card className="h-fit space-y-4 p-4 xl:sticky xl:top-24">
            <div>
              <div className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-white/40">Artwork settings</div>
              <div className="space-y-3">
                <Field label="Title">
                  <Input value={artTitle} onChange={(e) => setArtTitle(e.target.value)} placeholder="Glyph #001" />
                </Field>
                <Field label="Description">
                  <Textarea value={artDesc} onChange={(e) => setArtDesc(e.target.value)} placeholder="Describe the piece…" className="min-h-[70px]" />
                </Field>
                <Field label="Collection">
                  <Select value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
                    <option value="">— No collection —</option>
                    {collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="AI art style">
                  <Select value={style} onChange={(e) => setStyle(e.target.value)}>
                    {DEMO_STYLES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Color palette">
                  <Select value={palette} onChange={(e) => setPalette(e.target.value)}>
                    {DEMO_PALETTES.map((p) => (
                      <option key={p.name}>{p.name}</option>
                    ))}
                  </Select>
                  <div className="mt-2 flex gap-1.5">
                    {(DEMO_PALETTES.find((p) => p.name === palette)?.colors ?? []).map((c) => (
                      <span key={c} className="h-5 w-5 rounded-md border border-white/20" style={{ background: c }} title={c} />
                    ))}
                  </div>
                </Field>
                <Field label="Aspect ratio">
                  <div className="flex flex-wrap gap-1.5">
                    {ASPECT_RATIOS.map((r) => (
                      <button
                        key={r}
                        onClick={() => setRatio(r)}
                        className={cx(
                          'rounded-lg border px-2.5 py-1.5 text-[11.5px] font-bold',
                          ratio === r ? 'border-electric/60 bg-electric/15 text-electric' : 'border-white/10 text-white/50 hover:text-white',
                        )}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </Field>
                <Field label="Art prompt">
                  <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="neon glow, deep navy background…" className="min-h-[70px] font-mono text-[12.5px]" />
                </Field>
              </div>
            </div>
            <div className="border-t border-white/[0.07] pt-3.5">
              <Button className="w-full" onClick={saveDraft} loading={saving} icon={<Icon name="check" size={15} />}>
                Save draft
              </Button>
              <p className="mt-2 text-[11px] leading-relaxed text-white/40">
                Saved to your gallery{supabaseConfigured ? ' and Supabase Storage-backed records' : ' in browser storage'}.
                Original designs only — do not upload copyrighted artwork you do not own.
              </p>
            </div>
          </Card>
        </div>
      )}

      {tab === 'traits' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-4 sm:p-5">
            <SectionHeader
              title="Trait manager"
              sub="Add, edit and delete traits across the standard categories"
              actions={
                <Button size="sm" variant="ghost" onClick={() => setTraits(generateTraits())} icon={<Icon name="refresh" size={13} />}>
                  Generate set
                </Button>
              }
            />
            <div className="space-y-2">
              {TRAIT_CATEGORIES.map((cat) => {
                const existing = traits.filter((t) => t.category === cat);
                return (
                  <div key={cat} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[12.5px] font-bold text-white/80">{cat}</span>
                      <Button
                        size="sm"
                        variant="subtle"
                        onClick={() => setTraits((prev) => [...prev, { category: cat, name: cat, value: '' }])}
                      >
                        + Add
                      </Button>
                    </div>
                    {existing.length === 0 && <p className="text-[12px] text-white/35">No values yet.</p>}
                    <div className="space-y-1.5">
                      {existing.map((t, i) => (
                        <div key={`${cat}-${i}`} className="flex gap-2">
                          <Input
                            value={t.value}
                            onChange={(e) =>
                              setTraits((prev) => prev.map((x) => (x === t ? { ...x, value: e.target.value } : x)))
                            }
                            placeholder="Value name"
                            className="py-1.5 text-[13px]"
                          />
                          <Button
                            variant="danger"
                            size="sm"
                            aria-label={`Delete ${t.value}`}
                            onClick={() => setTraits((prev) => prev.filter((x) => x !== t))}
                          >
                            <Icon name="trash" size={13} />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
          <Card className="h-fit p-4 sm:p-5">
            <SectionHeader title="Assigned attributes" sub={`${traits.length} traits in the current draft`} />
            {traits.length === 0 ? (
              <EmptyState icon="🧬" title="No traits yet" desc="Generate a set or add values manually." />
            ) : (
              <ul className="divide-y divide-white/[0.06]">
                {traits.map((t, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <div className="text-[13px] font-semibold text-white">{t.value || '(empty)'}</div>
                      <div className="text-[11.5px] text-white/40">{t.category}</div>
                    </div>
                    <Button size="sm" variant="subtle" onClick={() => setTraits((prev) => prev.filter((_, j) => j !== i))}>
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === 'rarity' && (
        <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
          <Card className="p-4 sm:p-5">
            <SectionHeader title="Rarity attribute organizer" sub="Enter the attribute counts you have collected" />
            <InfoNote>
              Rarity percentages are computed <strong>only from the counts you supply</strong>. They are accurate for
              that dataset and meaningless without the complete collection supply — always state your dataset size when
              sharing results.
            </InfoNote>
            <div className="mt-4 space-y-2">
              {rarityRows.map((r, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_80px_36px] gap-2">
                  <Select
                    value={r.category}
                    onChange={(e) => setRarityRows((prev) => prev.map((x, j) => (j === i ? { ...x, category: e.target.value } : x)))}
                    className="py-2 text-[13px]"
                    aria-label="Trait category"
                  >
                    {TRAIT_CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </Select>
                  <Input
                    value={r.value}
                    onChange={(e) => setRarityRows((prev) => prev.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                    placeholder="Value"
                    className="py-2 text-[13px]"
                    aria-label="Trait value"
                  />
                  <Input
                    type="number"
                    min={0}
                    value={r.count}
                    onChange={(e) => setRarityRows((prev) => prev.map((x, j) => (j === i ? { ...x, count: Math.max(0, Number(e.target.value)) } : x)))}
                    className="py-2 text-[13px]"
                    aria-label="Count"
                  />
                  <Button variant="danger" size="sm" aria-label="Remove row" onClick={() => setRarityRows((prev) => prev.filter((_, j) => j !== i))}>
                    ✕
                  </Button>
                </div>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setRarityRows((prev) => [...prev, { category: 'Accessories', value: '', count: 0 }])}>
                + Row
              </Button>
              <Button onClick={computeRarity}>Calculate rarity</Button>
            </div>
            {rarityNote && <p className="mt-3 text-[12.5px] text-amber-300">{rarityNote}</p>}
          </Card>

          <Card className="p-4 sm:p-5">
            <SectionHeader title="Rarity results" sub={rarityResult ? `Dataset supply: ${rarityResult[0]?.supply ?? 0} items` : 'Run a calculation to see results'} />
            {!rarityResult ? (
              <EmptyState icon="📊" title="No results yet" desc="Fill in counts and press Calculate rarity." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-white/10 text-[10.5px] uppercase tracking-wider text-white/40">
                      <th className="py-2 pr-3">Rank</th>
                      <th className="py-2 pr-3">Category</th>
                      <th className="py-2 pr-3">Value</th>
                      <th className="py-2 pr-3 text-right">Count</th>
                      <th className="py-2 text-right">Rarity %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rarityResult.map((r) => (
                      <tr key={`${r.category}-${r.value}`} className="border-b border-white/[0.05] text-white/75">
                        <td className="py-2.5 pr-3 font-mono text-electric">#{r.rank}</td>
                        <td className="py-2.5 pr-3">{r.category}</td>
                        <td className="py-2.5 pr-3 font-semibold text-white">{r.value}</td>
                        <td className="py-2.5 pr-3 text-right">{r.count}</td>
                        <td className="py-2.5 text-right font-bold text-white">{r.rarityPct.toFixed(2)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'metadata' && (
        <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          <Card className="p-4 sm:p-5">
            <SectionHeader
              title="NFT metadata (JSON)"
              sub="Name, description, image reference, attributes and collection info"
              actions={
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      navigator.clipboard?.writeText(JSON.stringify(metadata, null, 2));
                      toast('Metadata JSON copied.', 'success');
                    }}
                  >
                    ⧉ Copy
                  </Button>
                  <Button size="sm" onClick={() => downloadJson(`${metadata.name.replace(/\s+/g, '-').toLowerCase()}-metadata.json`, metadata)}>
                    <Icon name="download" size={13} /> Export JSON
                  </Button>
                </div>
              }
            />
            <pre className="max-h-[60vh] overflow-auto rounded-xl border border-white/10 bg-black/50 p-4 font-mono text-[12.5px] leading-relaxed text-electric-soft">
              {JSON.stringify(metadata, null, 2)}
            </pre>
            <p className="mt-3 text-[11.5px] text-white/40">
              The image field references your preview. Data-URL previews are exported as a placeholder token — keep the
              actual file (upload it to Supabase Storage) before publishing anywhere.
            </p>
          </Card>
          <Card className="h-fit p-4 sm:p-5">
            <SectionHeader title="Export options" />
            <div className="space-y-2.5">
              <Button
                variant="ghost"
                className="w-full justify-start"
                onClick={() => downloadFile('traits.csv', ['category,value'].concat(traits.map((t) => `${t.category},${t.value}`)).join('\n'))}
              >
                <Icon name="download" size={14} /> Export traits CSV
              </Button>
              <Button
                variant="ghost"
                className="w-full justify-start"
                onClick={() =>
                  downloadJson('artwork-payload.json', {
                    artwork: { ...metadata, image: preview || '' },
                    traits,
                    note: 'Includes full image data — handle with care.',
                  })
                }
              >
                <Icon name="download" size={14} /> Export full payload (with image)
              </Button>
              <Button variant="ghost" className="w-full justify-start" onClick={() => setTab('gallery')}>
                <Icon name="image" size={14} /> Go to gallery
              </Button>
            </div>
            <InfoNote tone="warn">
              No minting happens in this app. Never include private keys or seed phrases in any exported file.
            </InfoNote>
          </Card>
        </div>
      )}

      {tab === 'gallery' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <SearchInput value={gSearch} onChange={setGSearch} placeholder="Search artworks…" className="min-w-[220px] flex-1" />
            <Select value={gCollection} onChange={(e) => setGCollection(e.target.value)} className="w-auto min-w-[190px]" aria-label="Filter by collection">
              <option value="all">All collections</option>
              <option value="">Uncollected</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>

          {gallery.length === 0 ? (
            <EmptyState
              icon="🖼️"
              title="No artworks match"
              desc="Create a draft in the Studio tab, or adjust your filters."
              action={<Button onClick={() => setTab('studio')}>Open Studio</Button>}
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {gallery.map((a) => (
                <Card key={a.id} hover className="group overflow-hidden">
                  <button onClick={() => setPreviewArt(a)} className="relative block aspect-square w-full overflow-hidden bg-black/40">
                    <ArtImg src={a.imageUrl} alt={a.title} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
                    <div className="absolute bottom-2 left-2 flex gap-1">
                      {a.aiGenerated ? <Badge tone="info">AI</Badge> : <Badge tone="demo">Local</Badge>}
                    </div>
                  </button>
                  <div className="p-3">
                    <div className="truncate text-[13px] font-bold text-white">{a.title}</div>
                    <div className="mt-0.5 truncate text-[11.5px] text-white/40">
                      {collections.find((c) => c.id === a.collectionId)?.name ?? 'Uncollected'} · {a.traits.length} traits
                    </div>
                    <div className="mt-2 flex gap-1.5">
                      <Button
                        size="sm"
                        variant="subtle"
                        className="flex-1"
                        onClick={() => {
                          setEditArt(a);
                          setEditTitle(a.title);
                          setEditDesc(a.description);
                        }}
                      >
                        Edit
                      </Button>
                      <Button size="sm" variant="subtle" onClick={() => downloadImageSrc(a.imageUrl, `${a.title.replace(/[^\w\s-]/g, '').replace(/\s+/g, '-').toLowerCase()}.png`)} aria-label="Download artwork">
                        <Icon name="download" size={13} />
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => deleteArt(a)} aria-label="Delete artwork">
                        <Icon name="trash" size={13} />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Preview modal */}
      <Modal open={Boolean(previewArt)} onClose={() => setPreviewArt(null)} title={previewArt?.title ?? 'Artwork'} width="max-w-3xl">
        {previewArt && (
          <div className="space-y-4">
            <ArtImg src={previewArt.imageUrl} alt={previewArt.title} className="max-h-[55vh] w-full rounded-xl object-contain bg-black/50" />
            <div className="flex flex-wrap gap-1.5">
              <Badge tone="muted">{previewArt.style ?? 'No style'}</Badge>
              {previewArt.aiGenerated ? <Badge tone="info">AI-generated label</Badge> : <Badge tone="demo">Local artwork</Badge>}
              {previewArt.traits.map((t, i) => (
                <Badge key={i} tone="info">
                  {t.category}: {t.value}
                </Badge>
              ))}
            </div>
            <p className="text-sm leading-relaxed text-white/70">{previewArt.description || 'No description.'}</p>
            {previewArt.prompt && (
              <div className="rounded-xl border border-white/10 bg-black/40 p-3 font-mono text-[12px] text-white/60">
                prompt: {previewArt.prompt}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() =>
                  downloadJson(`${previewArt.title.replace(/[^\w\s-]/g, '').replace(/\s+/g, '-').toLowerCase()}-artwork.json`, {
                    ...previewArt,
                    image: previewArt.imageUrl.startsWith('data:') ? '<inline data-url — use gallery download for the file>' : previewArt.imageUrl,
                    exportedAt: new Date().toISOString(),
                    note: 'Exported from NFT AI AGENT. No minting performed.',
                  })
                }
              >
                <Icon name="download" size={14} /> Export info
              </Button>
              <Button variant="danger" onClick={() => deleteArt(previewArt)}>
                Delete
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit modal */}
      <Modal open={Boolean(editArt)} onClose={() => setEditArt(null)} title="Edit artwork">
        <div className="space-y-4">
          <Field label="Title">
            <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
          </Field>
          <Field label="Description">
            <Textarea value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditArt(null)}>
              Cancel
            </Button>
            <Button onClick={saveEdit} disabled={!editTitle.trim()}>
              Save changes
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
