// Minimal stroke icon set (24×24, currentColor) — no icon dependency.

import React from 'react';

const PATHS: Record<string, string> = {
  dashboard: 'M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z',
  chat: 'M21 12a8 8 0 0 1-8 8H4l1.7-3.4A8 8 0 1 1 21 12Zm-13-2h.01M12 12h.01M16 12h.01',
  spark: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Zm7 11 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z',
  search: 'M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm10 2-4.35-4.35',
  chart: 'M3 20h18M6 16V9m5 7V5m5 11v-6',
  layers: 'M12 3 2 8l10 5 10-5-10-5Zm-10 9 10 5 10-5M2 17l10 5 10-5',
  star: 'm12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z',
  doc: 'M6 2h8l4 4v16H6V2Zm8 0v4h4M9 13h6M9 17h6M9 9h2',
  gear: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm8-3.5-.9-1.6 1-1.8-2-2-1.8 1L14.7 6 14 4h-4l-.7 2-1.6 1-1.8-1-2 2 1 1.8L4 12l.9 1.6-1 1.8 2 2 1.8-1 1.6 1 .7 2h4l.7-2 1.6-1 1.8 1 2-2-1-1.8L20 12Z',
  shield: 'M12 3 4 6v6c0 4.5 3.2 7.9 8 9 4.8-1.1 8-4.5 8-9V6l-8-3Zm-3 9 2 2 4-4',
  bot: 'M12 3v3m-6 4a6 6 0 0 1 12 0v5a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-5Zm2 5h.01M14 14h.01M9 19v2m6-2v2',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  trash: 'M4 7h16M9 7V4h6v3m-8 0 1 14h8l1-14',
  edit: 'M4 20h4L20 8l-4-4L4 16v4Zm10-14 4 4',
  copy: 'M8 8h12v12H8V8Zm-4 8V4h12',
  download: 'M12 3v12m0 0 4-4m-4 4-4-4M4 19v2h16v-2',
  send: 'M3 11 21 3l-8 18-2.5-7.5L3 11Z',
  logout: 'M14 4h5v16h-5M10 8l-4 4 4 4m-4-4h9',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9c0-3.5 3.6-6 8-6s8 2.5 8 6',
  bell: 'M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6Zm4 10h4',
  refresh: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5',
  arrow: 'M5 12h14m0 0-5-5m5 5-5 5',
  check: 'm5 13 4 4L19 7',
  image: 'M4 5h16v14H4V5Zm0 10 4-4 3 3 4-5 5 6M9 9h.01',
  play: 'M7 4v16l13-8L7 4Z',
  pause: 'M8 4h3v16H8V4Zm5 0h3v16h-3V4Z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v5l3 3',
  book: 'M4 4h7a3 3 0 0 1 3 3v14a3 3 0 0 0-3-3H4V4Zm16 0h-7a3 3 0 0 0-3 3v14a3 3 0 0 1 3-3h7V4Z',
  mail: 'M3 6h18v12H3V6Zm0 1 9 7 9-7',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5V11Zm7 4v2',
  filter: 'M3 5h18l-7 8v6l-4 2v-8L3 5Z',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-9-9h18M12 3c2.5 2.4 3.8 5.6 3.8 9S14.5 18.6 12 21c-2.5-2.4-3.8-5.6-3.8-9S9.5 5.4 12 3Z',
};

export type IconName = keyof typeof PATHS | string;

export function Icon({ name, size = 18, className, strokeWidth = 1.8 }: { name: IconName; size?: number; className?: string; strokeWidth?: number }) {
  const d = PATHS[name] ?? PATHS.dashboard;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d={d} />
    </svg>
  );
}
