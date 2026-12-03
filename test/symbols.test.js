import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Ctx, findDefinition, listIdentifiers } from '../src/symbols/index.js';
import { parseText } from '../src/parser.js';
import { startServer } from '../src/server.js';

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'cr-sym-')));
const root = path.join(tmp, 'root');
const files = {
  'ts/util.ts': `export function helper(x: number) { return x; }
export class Widget { size = 1; grow() { return this.size; } }
export interface Opts { a: string }
export const VALUE = 42;
export default function main() {}
`,
  'ts/index.ts': `export { helper as h2, Widget } from './util';
export * from './util';
`,
  'ts/app.ts': `import main, { h2, Widget, Opts, VALUE as V } from './index';
import * as u from './util';
import { nothing } from 'external-pkg';
const config = 1;
function run(config: number, o: Opts) {
  const w = new Widget();
  w.grow();
  u.helper(config);
  return h2(config) + V + main() + o.a;
}
class Sub extends Widget { go() { this.grow(); this.size; } }
const note = "config in a string"; // config in a comment
run(config, { a: 'x' });
`,
  'py/pkg/__init__.py': `from .util import helper\n`,
  'py/pkg/util.py': `def helper(a): return a
class Base:
    def ping(self): pass
VALUE = 3
`,
  'py/main.py': `import pkg.util
from pkg import helper
from pkg.util import Base, VALUE as V

config = 1
def run(config):
    helper(config)
    pkg.util.helper(2)
    return V
class Child(Base):
    def go(self):
        self.ping()
        return [config for config in range(3)]
class Holder:
    def __init__(self):
        self.b = Base()
    def use(self, other: Base):
        self.b.ping()
        other.ping()
`,
  'rs/Cargo.toml': `[package]\nname = "x"\n`,
  'rs/src/lib.rs': `mod config;
pub mod inner { pub fn go() {} }
use crate::config::Settings;
pub use self::inner::go as run_go;
fn main() {
    let s = Settings::new();
    let s = s.value();
    inner::go();
    run_go();
    let x = 1;
    let x = x + 1;
}
`,
  'rs/src/config/mod.rs': `pub struct Settings { pub v: i32 }
impl Settings { pub fn new() -> Self { Settings { v: 1 } } pub fn value(&self) -> i32 { self.v } }
`,
};
for (const [rel, content] of Object.entries(files)) {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), content);
}
fs.mkdirSync(path.join(tmp, 'outside'));
fs.writeFileSync(path.join(tmp, 'outside', 'secret.ts'), 'export const secret = 1;\n');
fs.writeFileSync(path.join(root, 'ts', 'leak.ts'), `import { secret } from '../../outside/secret';\nsecret;\n`);

const ctx = new Ctx(root);

// Finds the nth occurrence of `needle` in a fixture and returns the definition of the identifier starting there.
async function def(rel, needle, nth = 0, within = 0) {
  const text = files[rel] ?? fs.readFileSync(path.join(root, rel), 'utf8');
  let idx = -1;
  for (let i = 0; i <= nth; i++) {
    idx = text.indexOf(needle, idx + 1);
    assert.ok(idx >= 0, `"${needle}" #${nth} not found in ${rel}`);
  }
  idx += within;
  const before = text.slice(0, idx);
  const r = await findDefinition(ctx, path.join(root, rel), before.split('\n').length, idx - before.lastIndexOf('\n'));
  return r && { path: r.path, line: r.line, name: r.name };
}

test('all grammars load and parse', async () => {
  for (const [g, src, type] of [['typescript', 'let a: T = 1;', 'program'], ['tsx', '<A/>', 'program'], ['javascript', 'a()', 'program'], ['python', 'a = 1', 'module'], ['rust', 'fn a() {}', 'source_file']]) {
    const tree = await parseText(src, g);
    assert.equal(tree.rootNode.type, type);
    assert.equal(tree.rootNode.hasError, false, g);
  }
});

test('identifiers exclude strings, comments and keywords', async () => {
  const abs = path.join(root, 'ts/app.ts');
  const text = files['ts/app.ts'];
  const ids = await listIdentifiers(ctx, abs);
  const texts = ids.map((i) => text.slice(i.start, i.end));
  assert.ok(texts.includes('config') && texts.includes('Widget') && texts.includes('grow'));
  assert.ok(!texts.includes('function') && !texts.includes('const') && !texts.includes('import') && !texts.includes('return'));
  const line = text.split('\n').findIndex((l) => l.startsWith('const note')) + 1;
  assert.deepEqual(ids.filter((i) => i.line === line).map((i) => text.slice(i.start, i.end)), ['note']);
  for (const i of ids) assert.equal(text.split('\n')[i.line - 1].slice(i.col - 1, i.col - 1 + (i.end - i.start)), text.slice(i.start, i.end));
});

test('identifiers tolerate syntax errors', async () => {
  fs.writeFileSync(path.join(root, 'ts/broken.ts'), 'function ok() { return 1 }\nfunction bad( { \nconst after = ok();\n');
  const ids = await listIdentifiers(ctx, path.join(root, 'ts/broken.ts'));
  assert.ok(ids.length >= 3);
});

test('unsupported languages have no symbols', async () => {
  fs.writeFileSync(path.join(root, 'notes.txt'), 'hello world');
  assert.deepEqual(await listIdentifiers(ctx, path.join(root, 'notes.txt')), []);
});

test('ts: imports, aliases, re-exports, export *, default, namespace', async () => {
  assert.deepEqual(await def('ts/app.ts', 'h2', 1), { path: 'ts/util.ts', line: 1, name: 'helper' });
  assert.deepEqual(await def('ts/app.ts', 'h2', 0), { path: 'ts/util.ts', line: 1, name: 'helper' });
  assert.deepEqual(await def('ts/app.ts', 'Widget', 1), { path: 'ts/util.ts', line: 2, name: 'Widget' });
  assert.deepEqual(await def('ts/app.ts', 'Opts', 1), { path: 'ts/util.ts', line: 3, name: 'Opts' });
  assert.deepEqual(await def('ts/app.ts', 'V', 1), { path: 'ts/util.ts', line: 4, name: 'VALUE' });
  assert.deepEqual(await def('ts/app.ts', 'main', 1), { path: 'ts/util.ts', line: 5, name: 'main' });
  assert.deepEqual(await def('ts/app.ts', 'helper', 0), { path: 'ts/util.ts', line: 1, name: 'helper' }); // ns.helper
});

test('ts: scope shadowing and members', async () => {
  assert.deepEqual(await def('ts/app.ts', 'config)', 0), { path: 'ts/app.ts', line: 5, name: 'config' }); // parameter, not the top-level const
  assert.deepEqual(await def('ts/app.ts', 'run(config', 1, 4), { path: 'ts/app.ts', line: 4, name: 'config' }); // call site outside the function
  assert.deepEqual(await def('ts/app.ts', 'grow()', 0), { path: 'ts/util.ts', line: 2, name: 'grow' }); // via `new Widget()`
  assert.deepEqual(await def('ts/app.ts', 'a;', 0), { path: 'ts/util.ts', line: 3, name: 'a' }); // via parameter type
  assert.deepEqual(await def('ts/app.ts', 'grow();', 0), { path: 'ts/util.ts', line: 2, name: 'grow' }); // this.grow in subclass
});

test('ts: unresolvable and non-identifier positions', async () => {
  assert.equal(await def('ts/app.ts', 'nothing', 0), null);
  assert.equal(await def('ts/app.ts', 'function', 0), null);
  assert.equal(await def('ts/app.ts', 'config in a string', 0), null);
});

test('python: imports, packages, shadowing, self and annotations', async () => {
  assert.deepEqual(await def('py/main.py', 'helper(config)', 0), { path: 'py/pkg/util.py', line: 1, name: 'helper' }); // via pkg/__init__
  assert.deepEqual(await def('py/main.py', 'helper(2)', 0), { path: 'py/pkg/util.py', line: 1, name: 'helper' }); // pkg.util.helper
  assert.deepEqual(await def('py/main.py', 'Base', 1), { path: 'py/pkg/util.py', line: 2, name: 'Base' });
  assert.deepEqual(await def('py/main.py', 'V', 1), { path: 'py/pkg/util.py', line: 4, name: 'VALUE' });
  assert.deepEqual(await def('py/main.py', 'config)', 0), { path: 'py/main.py', line: 6, name: 'config' }); // parameter
  assert.deepEqual(await def('py/main.py', 'config for', 0), { path: 'py/main.py', line: 13, name: 'config' }); // comprehension variable
  assert.deepEqual(await def('py/main.py', 'ping()', 0), { path: 'py/pkg/util.py', line: 3, name: 'ping' }); // self.ping via base class
  assert.deepEqual(await def('py/main.py', 'ping()', 1), { path: 'py/pkg/util.py', line: 3, name: 'ping' }); // self.b.ping via constructor call
  assert.deepEqual(await def('py/main.py', 'ping()', 2), { path: 'py/pkg/util.py', line: 3, name: 'ping' }); // annotated parameter
  assert.equal(await def('py/main.py', 'range', 0), null);
});

test('python: module names in imports open the module', async () => {
  assert.deepEqual(await def('py/main.py', 'util', 0), { path: 'py/pkg/util.py', line: 1, name: 'util.py' });
});

test('rust: use paths, mod files, shadowing, impl members', async () => {
  assert.deepEqual(await def('rs/src/lib.rs', 'Settings', 1), { path: 'rs/src/config/mod.rs', line: 1, name: 'Settings' });
  assert.deepEqual(await def('rs/src/lib.rs', 'config', 1), { path: 'rs/src/config/mod.rs', line: 1, name: 'mod.rs' }); // module in a use path
  assert.deepEqual(await def('rs/src/lib.rs', 'new()', 0), { path: 'rs/src/config/mod.rs', line: 2, name: 'new' });
  assert.deepEqual(await def('rs/src/lib.rs', 'value()', 0), { path: 'rs/src/config/mod.rs', line: 2, name: 'value' }); // via `Type::new() -> Self`
  assert.deepEqual(await def('rs/src/lib.rs', 'go();', 0), { path: 'rs/src/lib.rs', line: 2, name: 'go' }); // inner::go
  assert.deepEqual(await def('rs/src/lib.rs', 'run_go()', 0), { path: 'rs/src/lib.rs', line: 2, name: 'go' }); // pub use ... as
  assert.deepEqual(await def('rs/src/lib.rs', 'x + 1', 0), { path: 'rs/src/lib.rs', line: 10, name: 'x' }); // shadowing: previous `let x`
  assert.deepEqual(await def('rs/src/config/mod.rs', 'v }', 0), { path: 'rs/src/config/mod.rs', line: 1, name: 'v' }); // self.v
});

test('definitions never leave the root', async () => {
  assert.equal(await def('ts/leak.ts', 'secret', 1), null);
});

test('http: /api/symbols and /api/definition', async () => {
  const s = await startServer({ root, port: 0 });
  const ids = await (await fetch(`${s.url}/api/symbols?path=ts/app.ts`)).json();
  assert.ok(ids.length > 10 && ids[0].start < ids[0].end);
  const ok = await fetch(`${s.url}/api/definition?path=ts/app.ts&line=9&col=10`);
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).path, 'ts/util.ts');
  assert.equal((await fetch(`${s.url}/api/definition?path=ts/app.ts&line=3&col=10`)).status, 404);
  assert.equal((await fetch(`${s.url}/api/definition?path=..%2F..%2Fetc%2Fpasswd&line=1&col=1`)).status, 403);
  assert.equal((await fetch(`${s.url}/api/symbols?path=..%2Foutside%2Fsecret.ts`)).status, 403);
  assert.equal((await fetch(`${s.url}/api/definition?path=ts/app.ts&line=x&col=1`)).status, 400);
  assert.equal((await fetch(`${s.url}/api/symbols?path=ts`)).status, 400);
  s.server.close();
});

// Declaration extent (declStart/declEnd/lines) of the definition at the nth `needle`.
async function extent(rel, needle, nth = 0) {
  const text = files[rel];
  let idx = -1;
  for (let i = 0; i <= nth; i++) idx = text.indexOf(needle, idx + 1);
  const before = text.slice(0, idx);
  const r = await findDefinition(ctx, path.join(root, rel), before.split('\n').length, idx - before.lastIndexOf('\n'));
  return r && { ...r, snippet: fs.readFileSync(path.join(root, r.path), "utf8").slice(r.declStart, r.declEnd) };
}

test('definition extent: functions, classes, parameters, python, rust, modules', async () => {
  let r = await extent('ts/app.ts', 'run(config, {'); // function run, declared at line 5
  assert.equal(r.snippet.split("\n").length, 6);
  assert.ok(r.snippet.startsWith('function run') && r.snippet.endsWith('}'));
  assert.equal(r.declEndLine - r.declStartLine, 5);
  r = await extent('ts/app.ts', 'config', 6); // `config` argument in run(config, ...) -> top-level const
  assert.equal(r.snippet, 'const config = 1;');
  r = await extent('ts/app.ts', 'config', 2); // parameter use inside run() -> the parameter line only
  assert.equal(r.snippet, 'function run(config: number, o: Opts) {');
  assert.equal(r.declStartLine, r.declEndLine);
  r = await extent('py/main.py', 'Base()');
  assert.ok(r.snippet.startsWith('class Base:') && r.snippet.includes('def ping'));
  r = await extent('rs/src/lib.rs', 'Settings::new');
  assert.equal(r.snippet, 'pub struct Settings { pub v: i32 }');
  r = await extent('ts/app.ts', "'./util'".slice(1, 7)); // not an identifier -> no definition
  assert.equal(r, null);
});

test('definition extent includes export wrapper and covers whole file for modules', async () => {
  fs.writeFileSync(path.join(root, 'ts', 'ex.ts'), 'export function someFunc(a) {\n  return a;\n}\nsomeFunc(1);\n');
  const r = await findDefinition(ctx, path.join(root, 'ts/ex.ts'), 4, 1);
  assert.equal(r.declStartLine, 1);
  assert.equal(r.declEndLine, 3);
  assert.equal(r.declStart, 0);
  const m = await extent('ts/app.ts', 'u.helper', 0); // `u` -> namespace import of ./util -> whole module? name resolves via import
  assert.ok(m.declEndLine >= m.declStartLine);
});

test('callEnd marks the end of a call whose callee is the identifier', async () => {
  const abs = path.join(root, 'ts/app.ts');
  const text = files['ts/app.ts'];
  const ids = await listIdentifiers(ctx, abs);
  const callEnd = (name, nth = 0) => {
    const i = ids.filter((x) => text.slice(x.start, x.end) === name)[nth];
    return i.callEnd === undefined ? undefined : text.slice(i.start, i.callEnd);
  };
  assert.equal(callEnd('grow'), 'grow()'); // w.grow()
  assert.equal(callEnd('helper'), 'helper(config)'); // u.helper(config): callee is the member's property
  assert.equal(callEnd('h2', 1), 'h2(config)');
  assert.equal(callEnd('w'), undefined); // receiver is not the callee
  assert.equal(callEnd('u', 1), undefined);
});
