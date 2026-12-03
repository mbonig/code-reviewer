// Language detection and syntax highlighting via highlight.js (served from /vendor/highlight.js/).
const BASE = '/vendor/highlight.js/es/';

// extension -> highlight.js language module name
const LANG_BY_EXT = {
  ts: 'typescript', tsx: 'typescript', mts: 'typescript', cts: 'typescript',
  js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript',
  py: 'python', rs: 'rust', go: 'go', java: 'java', c: 'c', h: 'c', cpp: 'cpp', hpp: 'cpp',
  json: 'json', css: 'css', html: 'xml', xml: 'xml', md: 'markdown', yml: 'yaml', yaml: 'yaml',
  sh: 'bash', bash: 'bash', sql: 'sql', rb: 'ruby', php: 'php',
};

export function languageFor(filename) {
  const dot = filename.lastIndexOf('.');
  if (dot < 0) return null;
  return LANG_BY_EXT[filename.slice(dot + 1).toLowerCase()] ?? null;
}

let corePromise;
const registered = new Map();

function loadCore() {
  corePromise ??= import(BASE + 'core.min.js').then((m) => m.default);
  return corePromise;
}

// Resolves to highlighted HTML (escaped by highlight.js), or null if the file type is unknown.
export async function highlight(text, filename) {
  const lang = languageFor(filename);
  if (!lang) return null;
  const hljs = await loadCore();
  if (!registered.has(lang)) {
    registered.set(lang, import(`${BASE}languages/${lang}.min.js`).then((m) => hljs.registerLanguage(lang, m.default)));
  }
  await registered.get(lang);
  return hljs.highlight(text, { language: lang, ignoreIllegals: true }).value;
}
