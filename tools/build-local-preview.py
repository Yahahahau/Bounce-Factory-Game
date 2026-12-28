"""Rebuild assets/local-preview.js (used only when index.html is opened by double-click, without a web server)."""
import base64, json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
files = [f"audio/{n}.mp3" for n in ("shot", "break", "buy", "click", "hit", "voice")] + [f"sprites/{n}.xml" for n in ("impact", "bobai")] + ["sprites/coin-face.png"]
data = {f: base64.b64encode((root / f).read_bytes()).decode() for f in files}
(root / "assets/local-preview.js").write_text("window.LOCAL_PREVIEW=" + json.dumps(data) + ";\n", encoding="utf-8")
