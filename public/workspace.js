// Loads and saves .code-reviewer/workspace.json through the server.
import { sanitizeView, DEFAULT_VIEW } from './viewport-geometry.js';
const DEBOUNCE_MS = 300;
let doc = { version: 1, windows: [] }; // last loaded document; unknown top-level keys are carried through
let enabled = false;
let timer = null;
let pending = null; // getter for the current state: { windows, links, viewport }
let lastSaved = null;

export async function loadWorkspace() {
  try {
    const res = await fetch('/api/workspace');
    if (res.ok) doc = await res.json();
  } catch {
    // keep the empty workspace
  }
  lastSaved = JSON.stringify({ windows: doc.windows, links: doc.links ?? [], viewport: sanitizeView(doc.viewport) ?? { ...DEFAULT_VIEW } });
  return doc;
}

function send(keepalive = false) {
  timer = null;
  const state = pending?.();
  if (!state) return;
  const serialized = JSON.stringify(state);
  if (serialized === lastSaved) return;
  lastSaved = serialized;
  doc = { ...doc, ...state };
  fetch('/api/workspace', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(doc),
    keepalive,
  }).catch(() => {
    lastSaved = null; // retry on the next change
  });
}

// Saves are ignored until enableSaving() so restoring does not write back.
export function enableSaving() {
  enabled = true;
}

export function scheduleSave(getState) {
  if (!enabled) return;
  pending = getState;
  clearTimeout(timer);
  timer = setTimeout(send, DEBOUNCE_MS);
}

addEventListener('pagehide', () => {
  if (timer !== null) {
    clearTimeout(timer);
    send(true);
  }
});
