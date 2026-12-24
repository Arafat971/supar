// Seed data for local demo mode. EVERY seeded record is synthetic and is
// surfaced in the UI as "Demo data". No figure here represents a real market.

import type {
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
  Plan,
  PlatformSettings,
  Profile,
  ResearchReport,
  WatchItem,
} from './types';
import { nowIso, uid } from './format';

/** Deterministic synthetic artwork thumbnail (inline SVG → data URL). */
export function demoArtworkSvg(seed: number, title: string, style = 'Abstract'): string {
  const palettes = [
    ['#a855f7', '#3b82f6', '#22d3ee'],
    ['#f472b6', '#a855f7', '#6366f1'],
    ['#22d3ee', '#34d399', '#3b82f6'],
    ['#fbbf24', '#f472b6', '#8b5cf6'],
    ['#60a5fa', '#c084fc', '#22d3ee'],
  ];
  const [c1, c2, c3] = palettes[seed % palettes.length];
  const shapes: string[] = [];
  let s = seed * 9301 + 49297;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < 7; i++) {
    const x = Math.round(rnd() * 320);
    const y = Math.round(rnd() * 320);
    const r = Math.round(20 + rnd() * 90);
    const op = (0.25 + rnd() * 0.5).toFixed(2);
    const col = [c1, c2, c3][i % 3];
    if (i % 3 === 0) shapes.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" opacity="${op}"/>`);
    else if (i % 3 === 1)
      shapes.push(
        `<rect x="${x - r / 2}" y="${y - r / 2}" width="${r}" height="${r}" rx="14" fill="${col}" opacity="${op}" transform="rotate(${Math.round(rnd() * 60 - 30)} ${x} ${y})"/>`,
      );
    else
      shapes.push(
        `<polygon points="${x},${y - r} ${x + r},${y + r} ${x - r},${y + r}" fill="${col}" opacity="${op}"/>`,
      );
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a0e20"/><stop offset="1" stop-color="#141b3d"/></linearGradient></defs><rect width="360" height="360" fill="url(#bg)"/><g>${shapes.join('')}</g><rect x="0" y="300" width="360" height="60" fill="#04050c" opacity="0.55"/><text x="16" y="336" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#ffffff" opacity="0.92">${title.replace(/[<&>]/g, '').slice(0, 26)}</text><text x="16" y="354" font-family="Arial, sans-serif" font-size="10" fill="#67e8f9" opacity="0.85">DEMO · ${style}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const H = (d: number) => new Date(Date.now() - d * 3600_000).toISOString();

function seedAgents(): Agent[] {
  return [
    {
      key: 'research',
      name: 'NFT Research Agent',
      icon: '🔎',
      responsibility: 'Collects permitted public NFT information, summarizes projects, compares collections, flags missing data and cites sources.',
      enabled: true,
      status: 'idle',
      lastRunAt: H(26),
    },
    {
      key: 'market',
      name: 'NFT Market Analysis Agent',
      icon: '📈',
      responsibility: 'Monitors selected collections from connected data providers, compares observed changes and drafts market summaries. Never invents prices.',
      enabled: true,
      status: 'idle',
      lastRunAt: H(30),
    },
    {
      key: 'artwork',
      name: 'NFT Artwork Agent',
      icon: '🎨',
      responsibility: 'Drafts original art prompts, trait sets and style boards for the Creator Studio. Never copies copyrighted artwork.',
      enabled: true,
      status: 'idle',
      lastRunAt: null,
    },
    {
      key: 'collection',
      name: 'Collection Management Agent',
      icon: '🗂️',
      responsibility: 'Keeps collections organized: covers, artwork grouping, metadata consistency checks.',
      enabled: true,
      status: 'idle',
      lastRunAt: H(50),
    },
    {
      key: 'report',
      name: 'Report Generation Agent',
      icon: '📝',
      responsibility: 'Assembles research reports from saved data with explicit sources, research date and data limitations.',
      enabled: true,
      status: 'idle',
      lastRunAt: H(8),
    },
    {
      key: 'verification',
      name: 'Data Verification Agent',
      icon: '✅',
      responsibility: 'Cross-checks stored figures against their declared data source and flags anything unverified.',
      enabled: false,
      status: 'paused',
      lastRunAt: null,
    },
  ];
}

function seedTasks(): AgentTask[] {
  return [
    {
      id: uid('task'),
      userId: 'demo-user',
      title: 'Summarize Neon Glyphs project',
      objective: 'Collect public description, team info and contract details; flag anything unavailable.',
      agent: 'research',
      priority: 'medium',
      status: 'completed',
      progress: 100,
      simulated: true,
      result:
        'Simulated run (no backend scheduler connected). A completed summary would cite each public source and list unavailable fields explicitly.',
      createdAt: H(30),
      updatedAt: H(28),
      startedAt: H(30),
      finishedAt: H(28),
    },
    {
      id: uid('task'),
      userId: 'demo-user',
      title: 'Weekly watchlist activity digest',
      objective: 'Compare observed watchlist entries across the configured data provider and note missing intervals.',
      agent: 'market',
      priority: 'high',
      deadline: new Date(Date.now() + 2 * 86400_000).toISOString(),
      status: 'paused',
      progress: 45,
      simulated: true,
      createdAt: H(6),
      updatedAt: H(3),
      startedAt: H(5),
    },
    {
      id: uid('task'),
      userId: 'demo-user',
      title: 'Draft trait sheet for Aqua Minds',
      objective: 'Produce 7 trait categories with balanced value lists for the rarity organizer.',
      agent: 'artwork',
      priority: 'low',
      status: 'pending',
      progress: 0,
      simulated: true,
      createdAt: H(2),
      updatedAt: H(2),
    },
  ];
}

function seedApprovals(): Approval[] {
  return [
    {
      id: uid('appr'),
      userId: 'demo-user',
      type: 'publish',
      title: 'Publish “Q1 Research Digest” report',
      detail: 'Publishing content requires explicit approval. Nothing is published automatically.',
      status: 'pending',
      createdAt: H(5),
    },
    {
      id: uid('appr'),
      userId: 'demo-user',
      type: 'spend',
      title: 'Increase AI daily limit to 5,000 requests',
      detail: 'Spending-related configuration changes require approval. No payment provider is connected.',
      status: 'pending',
      createdAt: H(20),
    },
  ];
}

function seedLogs(): AgentLog[] {
  return [
    {
      id: uid('log'),
      userId: 'demo-user',
      taskId: undefined,
      agent: 'research',
      action: 'Collected project description from 2 declared public sources',
      startedAt: H(30),
      finishedAt: H(29),
      apiUsage: 3,
      approval: 'not_required',
    },
    {
      id: uid('log'),
      userId: 'demo-user',
      agent: 'report',
      action: 'Drafted report skeleton with sources + limitations sections',
      startedAt: H(8),
      finishedAt: H(7.8),
      apiUsage: 2,
      approval: 'pending',
    },
    {
      id: uid('log'),
      userId: 'demo-user',
      agent: 'market',
      action: 'Aborted: configured data provider returned no series for slug “demo-nope”',
      startedAt: H(3),
      finishedAt: H(3),
      apiUsage: 0,
      error: 'provider_empty_response',
      approval: 'not_required',
    },
  ];
}

function seedConversations(messages: ChatMessage[]): { conversations: Conversation[]; messages: ChatMessage[] } {
  const c1: Conversation = {
    id: uid('conv'),
    userId: 'demo-user',
    title: 'What is a floor price?',
    category: 'education',
    createdAt: H(40),
    updatedAt: H(39),
  };
  const c2: Conversation = {
    id: uid('conv'),
    userId: 'demo-user',
    title: 'Collection name brainstorm',
    category: 'ideas',
    createdAt: H(20),
    updatedAt: H(19),
  };
  messages.push(
    {
      id: uid('msg'),
      conversationId: c1.id,
      userId: 'demo-user',
      role: 'user',
      content: 'What does “floor price” mean in an NFT collection?',
      createdAt: H(40),
    },
    {
      id: uid('msg'),
      conversationId: c1.id,
      userId: 'demo-user',
      role: 'assistant',
      demo: true,
      content:
        '> 🏷️ **Demo response** — generated locally from a canned knowledge base. No AI API is connected.\n\nThe **floor price** is the lowest listed price for a single item in a collection at a given moment.\n\n- It changes with listings, sales and demand.\n- A single cheap item can move the floor, so it is not a valuation.\n- Always check the data source and timestamp before quoting a floor price.',
      createdAt: H(39),
    },
    {
      id: uid('msg'),
      conversationId: c2.id,
      userId: 'demo-user',
      role: 'user',
      content: 'Suggest a futuristic collection name about ocean AI.',
      createdAt: H(20),
    },
    {
      id: uid('msg'),
      conversationId: c2.id,
      userId: 'demo-user',
      role: 'assistant',
      demo: true,
      content:
        '> 🏷️ **Demo response** — local template generation, not an AI model.\n\n1. **Aqua Minds** — synthetic intelligences of the deep\n2. **Tidal Circuit** — where currents meet code\n3. **Coral Protocol** — reef-grown smart contracts\n4. **Abyssal Bloom** — bioluminescent generative art\n5. **Sonar Ghosts** — echoes in the machine ocean',
      createdAt: H(19),
    },
  );
  return { conversations: [c1, c2], messages };
}

function seedProjects(): NftProject[] {
  const base = [
    ['Neon Glyphs', 'A generative glyph set exploring light refraction in dark space.', 'in_progress', ['generative', 'abstract']],
    ['Aqua Minds', 'Synthetic intelligence portraits grown from ocean data.', 'draft', ['characters', 'ai-assisted']],
    ['Tidal Circuit', 'Circuit-board coral reefs as a long-form generative series.', 'idea', ['long-form']],
    ['Pixel Harbor', '16-bit harbor creatures with seasonal trait drops.', 'complete', ['pixel', 'gaming']],
  ] as const;
  return base.map(([name, description, status, tags], i) => ({
    id: uid('proj'),
    userId: 'demo-user',
    name,
    description,
    status: status as NftProject['status'],
    tags: [...tags],
    createdAt: H(24 * (7 - i)),
    updatedAt: H(12 * (6 - i)),
  }));
}

function seedCollections(): Collection[] {
  const base = [
    ['Neon Glyphs', 'Core glyph collection — 5 planned drops.', 'Abstract'],
    ['Aqua Minds', 'Portrait series of synthetic ocean intelligences.', 'Characters'],
    ['Pixel Harbor', 'Shipped 16-bit harbor set.', 'Pixel Art'],
    ['Tidal Circuit', 'Long-form generative coral circuits.', 'Generative'],
    ['Study Sketches', 'Loose experiments and prompt studies.', 'Mixed'],
  ] as const;
  return base.map(([name, description, theme], i) => ({
    id: uid('col'),
    userId: 'demo-user',
    name,
    description,
    theme,
    coverUrl: undefined,
    createdAt: H(24 * (10 - i)),
    updatedAt: H(6 * (8 - i)),
  }));
}

function seedArtworks(collections: Collection[]): Artwork[] {
  const base = [
    ['Glyph #001 — Refraction', 0, 'Abstract Art', true],
    ['Glyph #002 — Prism', 0, 'Abstract Art', true],
    ['Aqua Mind — Jelly', 1, 'Fantasy Characters', true],
    ['Aqua Mind — Ray', 1, 'Futuristic Art', true],
    ['Harbor Cat', 2, 'Pixel Art', false],
    ['Harbor Seal', 2, 'Pixel Art', false],
    ['Circuit Coral I', 3, 'Original Generative Art', true],
    ['Prompt Study — Neon Fog', 4, 'Cyberpunk Art', true],
  ] as const;
  return base.map(([title, ci, style, ai], i) => ({
    id: uid('art'),
    userId: 'demo-user',
    collectionId: collections[ci as number]?.id ?? null,
    title: title as string,
    description: `Demo artwork entry "${title}" — synthetic preview generated in-browser.`,
    imageUrl: demoArtworkSvg(i + 3, title as string, style as string),
    prompt: 'neon glow, deep navy background, electric blue rim light, high contrast',
    style: style as string,
    traits: [
      { category: 'Background', name: 'Background', value: i % 2 ? 'Deep Navy' : 'Void Black' },
      { category: 'Special Features', name: 'Glow', value: i % 3 ? 'Electric' : 'Soft Violet' },
    ],
    aiGenerated: ai as boolean,
    createdAt: H(24 * (9 - i)),
    updatedAt: H(24 * (9 - i)),
  }));
}

function seedWatchlist(): WatchItem[] {
  return [
    ['neon-glyphs', 'Neon Glyphs', 'Art', 'Watch for the second drop announcement.', H(72)],
    ['aqua-minds', 'Aqua Minds', 'Art', 'Team hasn\'t published a roadmap — data missing.', H(50)],
    ['pixel-harbor', 'Pixel Harbor', 'Gaming', 'Shipped product; track holder count when a provider is connected.', H(30)],
  ].map(([slug, name, category, notes, at]) => ({
    id: uid('watch'),
    userId: 'demo-user',
    slug: slug as string,
    name: name as string,
    category: category as string,
    notes: notes as string,
    addedAt: at as string,
    source: 'Demo dataset (synthetic)',
  }));
}

function seedReports(): ResearchReport[] {
  return [
    {
      id: uid('rep'),
      userId: 'demo-user',
      title: 'Neon Glyphs — collection overview (demo)',
      collection: 'Neon Glyphs',
      summary: 'Synthetic overview demonstrating the report format: sources, dates and limitations are always shown.',
      content: `# Neon Glyphs — Collection Overview\n\n> 🏷️ **Demonstration report** built from the local demo dataset. Not investment research.\n\n## Collection overview\n- **Theme:** generative light-refraction glyphs\n- **Chains:** demo entries only — no chain data is connected\n\n## Available statistics (demo)\n| field | value |\n|---|---|\n| items | synthetic |\n| floor price | not available |\n\n## Historical trends\nNo live historical series is connected. The charts in Market Analyzer use a synthetic demo dataset clearly labeled as such.\n\n## Data limitations\n- No OpenSea / Reservoir / on-chain provider connected\n- All figures on this page are synthetic\n- No financial guidance is provided`,
      sources: ['Demo dataset (synthetic)', 'User-entered notes'],
      limitations: [
        'No public NFT data provider connected',
        'Figures are synthetic and must not be quoted as real',
        'No historical series available',
      ],
      createdAt: H(26),
    },
    {
      id: uid('rep'),
      userId: 'demo-user',
      title: 'Market structure primer (demo)',
      summary: 'Educational walkthrough of how market data providers work, written as a demo report.',
      content: `# Market structure primer\n\n> 🏷️ **Demo report** — educational text, no live data.\n\n## How real integrations work\n1. An official provider API (OpenSea, Reservoir, or a public chain indexer) is called server-side.\n2. Credentials stay in server secrets; the browser never sees them.\n3. Responses are stored with a **source name** and **last-updated timestamp**.\n\n## What is missing here\n- Provider API keys are not configured in this environment\n- Therefore every figure shown in the app is labeled **demo**`,
      sources: ['Educational content (authored)', 'Demo dataset (synthetic)'],
      limitations: ['No live provider connected at build time'],
      createdAt: H(96),
    },
  ];
}

function seedLocalUsers(): Profile[] {
  return [
    {
      id: 'demo-admin',
      email: 'admin@nftai.demo',
      displayName: 'Demo Administrator',
      role: 'admin',
      status: 'active',
      createdAt: H(24 * 30),
      lastActiveAt: H(1),
      local: true,
    },
    {
      id: 'demo-user',
      email: 'user@nftai.demo',
      displayName: 'Demo Creator',
      role: 'user',
      status: 'active',
      createdAt: H(24 * 20),
      lastActiveAt: H(2),
      local: true,
    },
    {
      id: uid('u'),
      email: 'suspended.demo@example.com',
      displayName: 'Suspended Demo User',
      role: 'user',
      status: 'suspended',
      createdAt: H(24 * 12),
      lastActiveAt: H(24 * 9),
      local: true,
    },
  ];
}

function seedAiSettings(): AiSettings {
  return {
    provider: 'Not configured',
    model: '—',
    features: {
      assistant: true,
      researchSummary: true,
      generators: true,
      imageGeneration: false,
      agentAutomation: true,
    },
    dailyRequestLimit: 500,
    perUserDailyLimit: 50,
    maxResponseLength: 1200,
    temperature: 0.7,
  };
}

function seedApiConnections(): ApiConnection[] {
  return [
    {
      id: 'api-ai',
      kind: 'ai',
      label: 'AI provider (chat & research)',
      envVar: 'AI_API_KEY (Edge secret)',
      secretLocation: 'Supabase Edge Function secrets — server only',
      configured: false,
      status: 'missing',
      note: 'ai-chat function returns a clear 503 until a key is set.',
    },
    {
      id: 'api-market',
      kind: 'market',
      label: 'NFT market data (e.g. OpenSea / Reservoir)',
      envVar: 'MARKET_API_KEY (Edge secret)',
      secretLocation: 'Supabase Edge Function secrets — server only',
      configured: false,
      status: 'missing',
      note: 'Explorer shows the synthetic demo dataset until a provider is connected.',
    },
    {
      id: 'api-image',
      kind: 'image',
      label: 'Image generation API',
      envVar: 'IMAGE_API_KEY (Edge secret)',
      secretLocation: 'Supabase Edge Function secrets — server only',
      configured: false,
      status: 'missing',
      note: 'Creator Studio shows “not configured” instead of fake generations.',
    },
    {
      id: 'api-chain',
      kind: 'chain',
      label: 'Public blockchain data',
      envVar: 'CHAIN_RPC_URL (Edge secret)',
      secretLocation: 'Supabase Edge Function secrets — server only',
      configured: false,
      status: 'missing',
      note: 'No wallet, signing or private keys are ever used by this platform.',
    },
  ];
}

function seedPlans(): Plan[] {
  return [
    {
      id: 'free',
      name: 'Free',
      priceLabel: '$0',
      description: 'Explore the workspace with demo limits.',
      active: true,
      features: ['Dashboard & demo data', '10 AI requests/day (when connected)', 'Local drafts'],
      aiRequestsPerDay: 10,
      artworksPerDay: 3,
    },
    {
      id: 'basic',
      name: 'Basic',
      priceLabel: '$12 / mo',
      description: 'For creators starting their first collection.',
      active: true,
      features: ['Everything in Free', '100 AI requests/day', '50 artworks/day', 'Watchlist sync'],
      aiRequestsPerDay: 100,
      artworksPerDay: 50,
    },
    {
      id: 'pro',
      name: 'Pro',
      priceLabel: '$39 / mo',
      description: 'Research + creation for active studios.',
      active: true,
      features: ['Everything in Basic', '500 AI requests/day', 'Agent automation', 'Priority research reports'],
      aiRequestsPerDay: 500,
      artworksPerDay: 200,
    },
    {
      id: 'enterprise',
      name: 'Enterprise',
      priceLabel: 'Custom',
      description: 'Teams with custom limits and review needs.',
      active: false,
      features: ['Custom limits', 'SSO (roadmap)', 'Dedicated review workflow'],
      aiRequestsPerDay: 5000,
      artworksPerDay: 1000,
    },
  ];
}

function seedPlatform(): PlatformSettings {
  return {
    siteName: 'NFT AI AGENT',
    tagline: 'AI-assisted NFT research, creation & market intelligence',
    homepageHero: 'Welcome to NFT AI AGENT.',
    announcement: 'Demo environment · every synthetic figure is labeled · no financial transactions.',
    contactEmail: 'support@nftai-agent.example',
    supportPhone: '',
    footerText: 'NFT AI AGENT · Educational workspace. Not financial advice. No wallets, no keys, no trades.',
    language: 'en',
    logoUrl: '',
    accentColor: '#a855f7',
    navVisibility: {
      dashboard: true,
      assistant: true,
      creator: true,
      research: true,
      market: true,
      collections: true,
      watchlist: true,
      reports: true,
      agents: true,
      settings: true,
      admin: true,
    },
    showDemoBanner: true,
  };
}

function seedUsage(): { date: string; feature: string; requests: number }[] {
  const features = ['assistant', 'research summary', 'generators', 'reports'];
  const rows: { date: string; feature: string; requests: number }[] = [];
  for (let d = 13; d >= 0; d--) {
    const date = new Date(Date.now() - d * 86400_000).toISOString().slice(0, 10);
    features.forEach((f, fi) => {
      const base = [18, 7, 12, 4][fi];
      const wave = Math.round(base * (0.5 + ((d * 7 + fi * 13) % 10) / 10));
      rows.push({ date, feature: f, requests: wave });
    });
  }
  return rows;
}

export function seedAppData(): AppData {
  const collections = seedCollections();
  const messages: ChatMessage[] = [];
  const { conversations, messages: seededMessages } = seedConversations(messages);
  messages.push(...seededMessages);
  const artworks = seedArtworks(collections);

  return {
    version: 1,
    projects: seedProjects(),
    collections,
    artworks,
    watchlist: seedWatchlist(),
    reports: seedReports(),
    conversations,
    messages,
    activities: [
      { id: uid('act'), userId: 'demo-user', action: 'Signed in', detail: 'Local demo session started', kind: 'info', at: H(1) },
      { id: uid('act'), userId: 'demo-user', action: 'Artwork saved', detail: '“Circuit Coral I” added to Tidal Circuit', kind: 'success', at: H(4) },
      { id: uid('act'), userId: 'demo-user', action: 'Report generated', detail: 'Neon Glyphs — collection overview (demo)', kind: 'success', at: H(26) },
      { id: uid('act'), userId: 'demo-user', action: 'Watchlist updated', detail: 'Added Pixel Harbor', kind: 'info', at: H(30) },
      { id: uid('act'), userId: 'demo-user', action: 'AI unavailable', detail: 'ai-chat edge function not configured', kind: 'warn', at: H(31) },
      { id: uid('act'), userId: null, action: 'System', detail: 'Seeded local demo dataset (synthetic)', kind: 'info', at: H(99) },
    ],
    agents: seedAgents(),
    tasks: seedTasks(),
    approvals: seedApprovals(),
    memories: [
      { id: uid('mem'), userId: 'demo-user', kind: 'preference', label: 'Preferred styles', content: 'Cyberpunk, 3D Digital Art, Original Generative Art', createdAt: H(60) },
      { id: uid('mem'), userId: 'demo-user', kind: 'research', label: 'Last researched', content: 'Neon Glyphs overview (demo report)', createdAt: H(26) },
      { id: uid('mem'), userId: 'demo-user', kind: 'history', label: 'Completed task', content: 'Summarize Neon Glyphs project (simulated)', createdAt: H(28) },
    ],
    agentLogs: seedLogs(),
    aiSettings: seedAiSettings(),
    apiConnections: seedApiConnections(),
    plans: seedPlans(),
    platform: seedPlatform(),
    notifications: { reportReady: true, announcements: true, account: true, savedUpdates: false, email: false },
    usage: seedUsage(),
    localUsers: seedLocalUsers(),
  };
}

export const DEMO_CREDENTIALS = {
  admin: { email: 'admin@nftai.demo', password: 'Demo1234!' },
  user: { email: 'user@nftai.demo', password: 'Demo1234!' },
};

export function seedTimestamp(): string {
  return nowIso();
}
