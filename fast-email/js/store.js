// Everything the site remembers lives in this browser only.

const KEY = 'fast-email.v1';
export const MAX_BOXES = 10;

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.boxes)) {
      return { lang: 'en', alerts: false, active: '', seen: {}, ...saved };
    }
  } catch {
    // Unreadable or blocked storage: start fresh.
  }
  const lang = (navigator.language || '').toLowerCase().startsWith('bn') ? 'bn' : 'en';
  return { lang, alerts: false, active: '', boxes: [], seen: {} };
}

export const state = load();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private mode or full storage: the site still works until the tab closes.
  }
}

// Another tab changed the list of addresses.
export function onExternalChange(callback) {
  addEventListener('storage', (event) => {
    if (event.key !== KEY) return;
    Object.assign(state, load());
    callback();
  });
}

export const activeBox = () => state.boxes.find((b) => b.id === state.active) || null;

export function addBox(box) {
  state.boxes = [box, ...state.boxes.filter((b) => b.id !== box.id)].slice(0, MAX_BOXES);
  state.active = box.id;
  save();
}

export function dropBox(id) {
  state.boxes = state.boxes.filter((b) => b.id !== id);
  delete state.seen[id];
  if (state.active === id) state.active = state.boxes[0]?.id || '';
  save();
}

export const isSeen = (box, id) => (state.seen[box.id] || []).includes(id);

export function markSeen(box, id) {
  if (isSeen(box, id)) return;
  state.seen[box.id] = [...(state.seen[box.id] || []), id].slice(-100);
  save();
}
