// AI service layer.
//
// Live mode  → calls the `ai-chat` Supabase Edge Function (server-held key).
// Demo mode  → returns a clearly-labelled canned reply generated locally.
// The app NEVER presents a local reply as if a real model produced it.

import { CHAT_CATEGORIES, type ChatCategory } from './types';
import { invokeEdge } from './supabase';

export interface AiTurn {
  role: 'user' | 'assistant';
  content: string;
}

export type AiMode = 'live' | 'demo' | 'unconfigured';

export interface AiResult {
  content: string;
  mode: AiMode;
  /** Set when live mode failed — shown as an error notice, not as an answer. */
  error?: string;
  model?: string;
}

export const AI_NOT_CONFIGURED_NOTICE =
  'AI provider is not connected. Set the provider key as a Supabase Edge Function secret and deploy `ai-chat`, then retry. Until then the app uses clearly-labelled demo replies.';

export async function askAssistant(opts: {
  category: ChatCategory;
  question: string;
  history: AiTurn[];
  supabaseLive: boolean;
  token?: string;
}): Promise<AiResult> {
  if (opts.supabaseLive) {
    const res = await invokeEdge<{ content?: string; model?: string; error?: string; message?: string }>('ai-chat', {
      category: opts.category,
      messages: opts.history.slice(-12),
    });
    if (!res.ok) {
      const lower = res.error.toLowerCase();
      if (lower.includes('not configured') || lower.includes('ai_not_configured') || res.status === 503) {
        return { content: '', mode: 'unconfigured', error: AI_NOT_CONFIGURED_NOTICE };
      }
      return { content: '', mode: 'live', error: `AI request failed: ${res.error}` };
    }
    const data = res.data ?? {};
    if (!data.content) {
      return { content: '', mode: 'live', error: 'AI provider returned an empty response.' };
    }
    return { content: data.content, mode: 'live', model: data.model };
  }
  return demoReply(opts.category, opts.question);
}

const KNOWLEDGE: Record<ChatCategory, { intro: string; bullets: string[] }> = {
  education: {
    intro: 'Here is a plain-language walkthrough:',
    bullets: [
      '**Minting** means publishing a token reference on-chain; the artwork itself is usually stored off-chain.',
      '**Royalties** are optional creator fees enforced by marketplaces, not by every chain — rules vary.',
      '**Metadata immutability** depends on the storage choice (on-chain, IPFS, centralized).',
      'Always verify the contract address on a block explorer before judging a collection.',
    ],
  },
  market: {
    intro: 'Market research, done honestly:',
    bullets: [
      'Use **official provider APIs** (OpenSea, Reservoir, or a public indexer) and record the source + timestamp.',
      'Floors move on single listings — pair floor price with volume and unique owners.',
      'Missing data must be shown as missing; never fill gaps with guesses.',
      'This workspace only shows **labelled demo data** until a provider is connected.',
    ],
  },
  ideas: {
    intro: 'Collection concepts that are easy to extend:',
    bullets: [
      'A **theme + constraint** formula, e.g. “sea creatures rendered as circuit diagrams”.',
      'Plan 7 trait categories up front so rarity math works later.',
      'Draft the story first: who made it, why it exists, what holders get.',
      'Generate names with the Creator Studio, then refine for trademark clashes.',
    ],
  },
  art: {
    intro: 'Prompt craft for original artwork:',
    bullets: [
      'Structure: **style + subject + light + palette + composition + constraints**.',
      'Name the palette: “deep navy, purple and electric blue accents”.',
      'Add “original design — no copyrighted characters” as a safety constraint.',
      'Iterate one variable at a time so you can tell what changed.',
    ],
  },
  blockchain: {
    intro: 'Blockchain essentials for NFT work:',
    bullets: [
      'An NFT is a token id inside a contract; ownership is read from the chain.',
      'Gas fees depend on the chain and network congestion.',
      'Public data is readable by anyone — but this app never asks for private keys.',
      'Smart contract audits reduce (not eliminate) risk; verify the source yourself.',
    ],
  },
};

function demoReply(category: ChatCategory, question: string): AiResult {
  const k = KNOWLEDGE[category];
  const label = CHAT_CATEGORIES.find((c) => c.key === category)?.label ?? 'Assistant';
  const content = [
    `> 🏷️ **Demo reply** — written locally from a canned knowledge base. **No AI model was contacted.**`,
    '',
    `**${label}** · in response to: “${question.slice(0, 140)}${question.length > 140 ? '…' : ''}”`,
    '',
    k.intro,
    '',
    ...k.bullets.map((b) => `- ${b}`),
    '',
    '---',
    'Connect an AI provider (Supabase Edge secret `AI_API_KEY` + deploy the `ai-chat` function) to get real model responses here.',
  ].join('\n');
  return { content, mode: 'demo' };
}

export function suggestedQuestions(category: ChatCategory): string[] {
  const map: Record<ChatCategory, string[]> = {
    education: [
      'Explain how NFT minting works step by step',
      'What is a floor price and why does it move?',
      'How do royalties actually get paid out?',
    ],
    market: [
      'Which data sources should I trust for NFT stats?',
      'How do I compare two collections fairly?',
      'What numbers are missing from this dataset?',
    ],
    ideas: [
      'Brainstorm an ocean-themed generative collection',
      'Suggest 5 original collection names in a cyberpunk style',
      'What traits should a 10k collection have?',
    ],
    art: [
      'Write a cyberpunk art prompt for a lighthouse scene',
      'How should I structure prompts for 3D digital art?',
      'Suggest a palette for a minimalist collection',
    ],
    blockchain: [
      'Explain token standards (ERC-721 vs ERC-1155)',
      'What should I verify before trusting a contract?',
      'Where is NFT metadata usually stored?',
    ],
  };
  return map[category];
}
