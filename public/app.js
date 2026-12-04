import { openFile, restoreWindows, serializeState, windowBounds, clearAll, windowCount } from "./windows.js";
import { restoreView, onViewChange, setBoundsProvider, addToolbarButton } from "./viewport.js";
import "./recipe.js";
import { initSearch } from "./search.js";
import { loadWorkspace, enableSaving, scheduleSave } from "./workspace.js";

const tree = document.getElementById('tree');
initSearch(document.getElementById('search-button'));

async function load(path) {
  const res = await fetch('/api/tree?path=' + encodeURIComponent(path));
  if (!res.ok) throw new Error(res.statusText || String(res.status));
  return res.json();
}

function render(entries, ul) {
  for (const e of entries) {
    const li = document.createElement('li');
    li.setAttribute('role', 'treeitem');
    const row = document.createElement('span');
    row.className = 'node ' + e.type;
    const icon = document.createElement('span');
    icon.className = 'icon';
    icon.textContent = e.type === 'directory' ? '▸' : '';
    row.append(icon, e.name);
    li.append(row);
    ul.append(li);
    if (e.type === 'file') row.addEventListener('click', () => openFile(e));
    if (e.type === 'directory') {
      let children = null;
      let loaded = false;
      row.addEventListener('click', async () => {
        if (children && loaded) {
          const hide = !children.hidden;
          children.hidden = hide;
          icon.textContent = hide ? '▸' : '▾';
          li.setAttribute('aria-expanded', String(!hide));
          return;
        }
        if (!children) {
          children = document.createElement('ul');
          li.append(children);
        }
        children.replaceChildren();
        try {
          render(await load(e.path), children);
          loaded = true;
          icon.textContent = '▾';
          li.setAttribute('aria-expanded', 'true');
        } catch (err) {
          const msg = document.createElement('li');
          msg.className = 'error';
          msg.textContent = 'Failed to load (click folder to retry)';
          children.append(msg);
          icon.textContent = '▾';
        }
      });
    }
  }
}

try {
  render(await load(''), tree);
} catch {
  tree.innerHTML = '<li class="error">Failed to load directory</li>';
}

setBoundsProvider(windowBounds);

function confirmClear() {
  if (windowCount() === 0) return;
  if (window.confirm('Close all windows and remove all links?')) clearAll();
}
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
addToolbarButton('Clear all windows', 'Clear', `Clear all windows and links (${isMac ? 'Cmd' : 'Ctrl'}-Shift-A)`, confirmClear, 'wide');
window.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || !e.shiftKey || e.altKey || e.key.toLowerCase() !== 'a') return;
  if (e.target.closest?.('input, textarea, [contenteditable]')) return;
  e.preventDefault();
  confirmClear();
});
onViewChange(() => scheduleSave(serializeState));

try {
  const saved = await loadWorkspace();
  restoreView(saved.viewport); // before windows, so their anchors are measured at the restored zoom
  await restoreWindows(saved);
} finally {
  enableSaving();
  scheduleSave(serializeState); // prunes windows whose files disappeared
}
