# Notes for Claude

- `index.html` in the root is BUILT. Edit files in `src/`, then run `python3 tools/build.py`.
- Start with `src/FILES.md` to find the file you need; read only that file.
- `src/app/*.js` are pasted into one `<script>` in the order of `src/index.html`, so they share
  one scope. Top-level statements run in that order: keep the order when moving code.
- Syntax check after building:
  `node -e "const s=require('fs').readFileSync('index.html','utf8');for(const m of s.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(m[1]);console.log('ok')"`
- UI text is Norwegian. Never commit plan files (*.tpp, *.drproj, plan*.xml).
