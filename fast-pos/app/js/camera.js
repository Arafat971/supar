// Barcode scanning with the phone or laptop camera. Uses the browser's own reader where there is one
// (Android), otherwise the bundled ZXing reader, which is downloaded the first time it is needed.
import { html, $, $$, actions, modal, toast, UserError } from './ui.js';
import { t } from './i18n.js';
import { pickCode } from './lines.js';

const NATIVE = ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'itf', 'qr_code'];
let reader;
async function makeReader() {
  if ('BarcodeDetector' in window) {
    const have = await BarcodeDetector.getSupportedFormats().catch(() => []);
    if (have.includes('ean_13') && have.includes('code_128')) { const d = new BarcodeDetector({ formats: NATIVE.filter(f => have.includes(f)) }); return async v => (await d.detect(v))[0]?.rawValue; }
  }
  const z = await import('../vendor/zxing.mjs');
  await z.prepareZXingModule({ overrides: { locateFile: f => new URL(`../vendor/${f}`, import.meta.url).href }, fireImmediately: true });
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  return async v => {
    const k = Math.min(1, 960 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k; x.drawImage(v, 0, 0, c.width, c.height);
    return (await z.readBarcodes(x.getImageData(0, 0, c.width, c.height), { formats: ['EAN-13', 'EAN-8', 'Code128', 'Code39', 'UPC-A', 'UPC-E', 'ITF', 'QRCode'], maxNumberOfSymbols: 1 }))[0]?.text;
  };
}
function beep() {
  try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 1900; g.gain.value = 0.12; o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.09); o.onended = () => a.close(); } catch { /* no sound: the message on screen is enough */ }
  navigator.vibrate?.(60);
}
/** Calls onCode for each barcode. `many` keeps the camera open; otherwise it closes after the first. */
export async function camera(onCode, { many = false } = {}) {
  let stream, live = true;
  const d = modal(t('Scan with the camera'), html`<div class="cam"><video playsinline muted></video><i></i></div><p class="mut" role="status">${t('Starting the camera…')}</p>`,
    { size: 'sm', cls: 'cambox', onClose: () => { live = false; stream?.getTracks().forEach(x => x.stop()); }, foot: html`<button type="button" class="btn go" data-act="close">${t('Done')}</button>` });
  const msg = $('p', d), v = $('video', d);
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } });
  } catch (e) {
    msg.textContent = e.name === 'NotAllowedError' ? t('The camera is blocked. Allow it for this site in the browser settings, then try again.') : t('No camera was found on this device.');
    msg.className = 'bad'; return;
  }
  if (!live) return stream.getTracks().forEach(x => x.stop());
  v.srcObject = stream; await v.play().catch(() => {});
  try { reader ||= await makeReader(); } catch { msg.textContent = t('The barcode reader could not be loaded. Check the internet and try again.'); msg.className = 'bad'; return; }
  msg.textContent = t('Hold the barcode inside the frame.');
  let last = '', seen = 0;
  while (live) {
    const code = v.videoWidth ? await reader(v).catch(() => '') : '', now = performance.now();
    if (!live) break;
    if (code) {
      // The same code counts again only after it has left the picture for a moment.
      if (code !== last || now - seen > 1200) {
        beep(); if (!many) d.close();
        try { await onCode(code); if (many) { msg.className = 'ok'; msg.textContent = code; } } catch (e) { if (!(e instanceof UserError)) console.error(e); toast(e instanceof UserError ? e.message : t('Could not save. Nothing was changed. Try again.'), 'bad'); }
        if (!many) return;
      }
      last = code; seen = now;
    }
    await new Promise(r => setTimeout(r, 90));
  }
}
actions.cam = el => {
  const i = $('input', el.parentElement);
  if (i.id === 'pkq') return camera(pickCode, { many: true });
  return camera(code => { i.value = code; i.dispatchEvent(new Event('input', { bubbles: true })); });
};
