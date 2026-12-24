// CSV export helpers (RFC-4180 style quoting).

function escCell(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(escCell).join(',')];
  for (const row of rows) lines.push(row.map(escCell).join(','));
  return lines.join('\r\n');
}

export function downloadFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  downloadFile(filename, toCsv(headers, rows), 'text/csv;charset=utf-8');
}

export function downloadJson(filename: string, data: unknown): void {
  downloadFile(filename, JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
}

/** Download an image from a data:/blob: URL, or open a remote storage URL. */
export function downloadImageSrc(src: string, filename: string): void {
  if (src.startsWith('data:') || src.startsWith('blob:')) {
    const a = document.createElement('a');
    a.href = src;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }
  if (src.startsWith('http')) {
    window.open(src, '_blank', 'noopener,noreferrer');
    return;
  }
  throw new Error('Unsupported image source.');
}
