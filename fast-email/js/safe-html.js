// Turns an untrusted email body into a document for a script-free sandboxed frame.
//
// Three layers: active markup is stripped here, the frame has no "allow-scripts",
// and the frame document has its own Content-Security-Policy. Remote images stay
// blocked until the reader asks for them, because they tell the sender that the
// message was opened.

const DROP =
  'script,noscript,iframe,frame,frameset,object,embed,applet,base,meta,link,template,audio,video,source,portal';
const URL_ATTRS = ['src', 'href', 'action', 'formaction', 'background', 'poster', 'data', 'xlink:href'];

export const escapeHtml = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

const isRemote = (url) => /^\s*(https?:)?\/\//i.test(url || '');

/** Guerrilla Mail swaps images for a "blocked" placeholder that names the original. */
function originalImage(src) {
  const match = /(?:^|guerrillamail\.com)\/?res\.php\?(.*)$/i.exec(src || '');
  if (!match) return src;
  return new URLSearchParams(match[1]).get('q') || src;
}

function textToHtml(text) {
  const linked = escapeHtml(text).replace(
    /https?:\/\/(?:(?!&(?:quot|lt|gt|#39);)[^\s])+/g,
    (match) => {
      const url = match.replace(/[.,;:!?)\]]+$/, '');
      return `<a href="${url}">${url}</a>${match.slice(url.length)}`;
    },
  );
  return `<pre>${linked}</pre>`;
}

/** @returns {{ doc: string, hasRemoteImages: boolean }} */
export function buildMailDocument({ html, text }, showImages) {
  const parsed = new DOMParser().parseFromString(html || textToHtml(text || ''), 'text/html');
  parsed.querySelectorAll(DROP).forEach((node) => node.remove());

  let hasRemoteImages = false;
  for (const node of parsed.querySelectorAll('*')) {
    for (const { name, value } of [...node.attributes]) {
      const key = name.toLowerCase();
      const clean = value.replace(/[\u0000-\u0020]/g, '').toLowerCase();
      if (
        key.startsWith('on') ||
        key === 'srcdoc' ||
        key === 'srcset' ||
        key === 'ping' ||
        (URL_ATTRS.includes(key) && /^(javascript|vbscript|data:text)/.test(clean))
      ) {
        node.removeAttribute(name);
      } else if (key === 'background' && isRemote(value)) hasRemoteImages = true;
      else if (key === 'style' && /url\(\s*['"]?\s*(https?:)?\/\//i.test(value)) hasRemoteImages = true;
    }
  }

  for (const img of parsed.querySelectorAll('img')) {
    const src = originalImage(img.getAttribute('src'));
    if (!isRemote(src)) continue;
    hasRemoteImages = true;
    if (showImages) img.setAttribute('src', src);
    else img.removeAttribute('src');
  }

  for (const link of parsed.querySelectorAll('a[href], area[href]')) {
    if (!/^\s*(https?:|mailto:|tel:)/i.test(link.getAttribute('href'))) {
      link.removeAttribute('href');
      continue;
    }
    link.setAttribute('target', '_blank');
    link.setAttribute('rel', 'noopener noreferrer');
  }

  const styles = [...parsed.head.querySelectorAll('style')].map((s) => s.outerHTML).join('');
  const images = showImages ? 'data: https: http:' : 'data:';
  const doc = `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src ${images}">
<meta name="referrer" content="no-referrer">
<style>html{color-scheme:light}body{margin:0;padding:24px;font:16px/1.6 Arial,sans-serif;color:#21232a;background:#fff;overflow-wrap:anywhere}img{max-width:100%;height:auto}pre{white-space:pre-wrap;font:inherit;margin:0}@media(max-width:600px){body{padding:16px}}</style>
${styles}</head>${parsed.body.outerHTML}</html>`;
  return { doc, hasRemoteImages };
}
