
## Usage

```sh
npx code-reviewer [directory] [--port N] [--no-open]
# or
npm i -g code-reviewer && code-reviewer [directory]
```

Serves a local web UI (127.0.0.1 only, default port 3000) showing the directory tree of `directory` (default: current directory).

### Following symbols

In an open file window, identifiers (found by parsing the file with tree-sitter) are clickable. Clicking one opens the file that defines it in a new window 25px to the right, scrolled so the declaration sits at the same height as the symbol you clicked. Definitions are resolved with scope rules and by following imports and re-exports for TypeScript/JavaScript, Python and Rust. Symbols from outside the opened directory (packages, the standard library) are not resolved, and for method calls the receiver's type is only inferred from annotations, constructor calls and `Type::new()`-style functions returning `Self`.
