// Minimal, XSS-safe markdown renderer — builds React elements directly.
// Supported: headings, bold/italic/strike, inline code, fenced code blocks,
// ordered/unordered lists, blockquotes, links (http/https only), hr, paragraphs.

import React, { type ReactNode } from 'react';

const URL_RE = /^(https?:\/\/|mailto:)[^\s<>"']+$/i;

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // tokens: `code`, **bold**, *italic*, ~~strike~~, [label](url)
  const re = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|~~[^~]+~~|\[[^\]]+\]\([^)\s]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const tok = m[0];
    const key = `${keyPrefix}-t${i++}`;
    if (tok.startsWith('`')) {
      nodes.push(
        <code key={key} className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[0.9em] text-electric-soft">
          {tok.slice(1, -1)}
        </code>,
      );
    } else if (tok.startsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-white">
          {tok.slice(2, -2)}
        </strong>,
      );
    } else if (tok.startsWith('~~')) {
      nodes.push(
        <s key={key} className="opacity-70">
          {tok.slice(2, -2)}
        </s>,
      );
    } else if (tok.startsWith('*')) {
      nodes.push(
        <em key={key} className="italic">
          {tok.slice(1, -1)}
        </em>,
      );
    } else if (tok.startsWith('[')) {
      const mm = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(tok);
      if (mm && URL_RE.test(mm[2])) {
        nodes.push(
          <a
            key={key}
            href={mm[2]}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-electric underline decoration-electric/40 underline-offset-2 hover:decoration-electric"
          >
            {mm[1]}
          </a>,
        );
      } else {
        nodes.push(tok);
      }
    }
    last = m.index + tok.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

interface Block {
  type: 'h' | 'p' | 'ul' | 'ol' | 'code' | 'quote' | 'hr';
  level?: number;
  items?: string[];
  text?: string;
  lang?: string;
}

function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (/^```/.test(line)) {
      const lang = line.slice(3).trim();
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++; // closing fence
      blocks.push({ type: 'code', text: buf.join('\n'), lang });
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      blocks.push({ type: 'h', level: h[1].length, text: h[2] });
      i++;
      continue;
    }
    if (/^\s*([-*+])\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*+])\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*([-*+])\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }
    if (/^\s*>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
      blocks.push({ type: 'quote', text: buf.join(' ') });
      continue;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }
    const buf: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s|```|\s*[-*+]\s|\s*\d+[.)]\s|\s*>\s|\s*(-{3,}|\*{3,})\s*$)/.test(lines[i])
    ) {
      buf.push(lines[i++]);
    }
    blocks.push({ type: 'p', text: buf.join(' ') });
  }
  return blocks;
}

export function renderMarkdown(src: string): ReactNode {
  if (!src) return null;
  const blocks = parseBlocks(src);
  return (
    <div className="space-y-3 text-[14.5px] leading-relaxed">
      {blocks.map((b, bi) => {
        const key = `b${bi}`;
        if (b.type === 'h') {
          const cls =
            b.level === 1
              ? 'text-lg font-bold text-white'
              : b.level === 2
                ? 'text-base font-bold text-white'
                : 'text-sm font-semibold text-white/90';
          return (
            <div key={key} className={cls}>
              {renderInline(b.text ?? '', key)}
            </div>
          );
        }
        if (b.type === 'code') {
          return (
            <pre
              key={key}
              className="overflow-x-auto rounded-xl border border-white/10 bg-black/50 p-3 font-mono text-[12.5px] text-electric-soft"
            >
              <code>{b.text}</code>
            </pre>
          );
        }
        if (b.type === 'ul') {
          return (
            <ul key={key} className="list-disc space-y-1 pl-5 text-white/80">
              {(b.items ?? []).map((it, ii) => (
                <li key={`${key}-${ii}`}>{renderInline(it, `${key}-${ii}`)}</li>
              ))}
            </ul>
          );
        }
        if (b.type === 'ol') {
          return (
            <ol key={key} className="list-decimal space-y-1 pl-5 text-white/80">
              {(b.items ?? []).map((it, ii) => (
                <li key={`${key}-${ii}`}>{renderInline(it, `${key}-${ii}`)}</li>
              ))}
            </ol>
          );
        }
        if (b.type === 'quote') {
          return (
            <blockquote key={key} className="border-l-2 border-neon-purple/70 pl-3 text-white/70 italic">
              {renderInline(b.text ?? '', key)}
            </blockquote>
          );
        }
        if (b.type === 'hr') return <hr key={key} className="border-white/10" />;
        return (
          <p key={key} className="text-white/80">
            {renderInline(b.text ?? '', key)}
          </p>
        );
      })}
    </div>
  );
}

export function Markdown({ text, className }: { text: string; className?: string }) {
  return <div className={className}>{renderMarkdown(text)}</div>;
}
