// Loads and saves .code-reviewer/workspace.json through the server.
const DEBOUNCE_MS = 300;
let doc = { version: 1, windows: [] }; // last loaded document; unknown top-level keys are carried through
let enabled = false;
let timer = null;
let pending = null; // getter for the current windows array
let lastSaved = null;

export async function loadWorkspace() {
  try {
    const res = await fetch('/api/workspace');
    if (res.ok) doc = await res.json();
  } catch {
    // keep the empty workspace
  }
  lastSaved = JSON.stringify(doc.windows);
  return doc;
}

function send(keepalive = false) {
  timer = null;
  const windows = pending?.();
  if (!windows) return;
  const serialized = JSON.stringify(windows);
  if (serialized === lastSaved) return;
  lastSaved = serialized;
  doc = { ...doc, windows };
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

export function scheduleSave(getWindows) {
  if (!enabled) return;
  pending = getWindows;
  clearTimeout(timer);
  timer = setTimeout(send, DEBOUNCE_MS);
}

addEventListener('pagehide', () => {
  if (timer !== null) {
    clearTimeout(timer);
    send(true);
  }
});
