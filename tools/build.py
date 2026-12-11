"""Inline src/topcon.js and src/sample.js into index.html.

The viewer ships as one self-contained index.html. Edit the parser and the
example plan in src/, then run:  python3 tools/build.py
"""
from pathlib import Path

root = Path(__file__).resolve().parent.parent
page = root / "index.html"
s = page.read_text(encoding="utf-8")
start = s.index("/* ---------- Topcon Project / DynaRoad archive")
end = s.index("</script>", start)
code = (root / "src/topcon.js").read_text(encoding="utf-8") + "\n" + (root / "src/sample.js").read_text(encoding="utf-8")
page.write_text(s[:start] + code + s[end:], encoding="utf-8")
print("index.html built")
