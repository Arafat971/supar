// Barcodes for shelf labels: EAN-13, EAN-8 and Code 128. Returns the bars as a string of 1 and 0.
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const R = L.map(s => s.replace(/./g, c => 1 - c)), G = R.map(s => [...s].reverse().join(''));
const PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
export const eanCheck = s => String((10 - [...s].reverse().reduce((a, d, i) => a + d * (i % 2 ? 1 : 3), 0) % 10) % 10);
const isEan = s => /^(\d{8}|\d{13})$/.test(s) && eanCheck(s.slice(0, -1)) === s.at(-1);

const C128 = '212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232'.match(/.{6}/g);
const STOP = '2331112';
function code128(s) {
  // Digits are packed in pairs (set C) when the whole code is an even run of digits, which keeps labels narrow.
  const c = /^(\d\d)+$/.test(s) && s.length >= 4, v = c ? s.match(/../g).map(Number) : [...s].map(x => x.charCodeAt(0) - 32), start = c ? 105 : 104;
  const sum = v.reduce((a, x, i) => a + x * (i + 1), start) % 103;
  return [...[start, ...v, sum].map(x => C128[x]), STOP].map(w => [...w].map((n, i) => (i % 2 ? '0' : '1').repeat(n)).join('')).join('');
}
/** null when the code has characters a barcode cannot hold (for example Arabic letters). */
export function bars(s) {
  if (isEan(s) && s.length === 13) return `101${[...s.slice(1, 7)].map((d, i) => (PAR[s[0]][i] === 'L' ? L : G)[d]).join('')}01010${[...s.slice(7)].map(d => R[d]).join('')}101`;
  if (isEan(s)) return `101${[...s.slice(0, 4)].map(d => L[d]).join('')}01010${[...s.slice(4)].map(d => R[d]).join('')}101`;
  return /^[\x20-\x7e]{1,40}$/.test(s) ? code128(s) : null;
}
