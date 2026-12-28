from pathlib import Path
from shutil import copy2, copytree

root = Path(__file__).resolve().parent.parent
output = root / "pages-dist"
(output / "docs").mkdir(parents=True, exist_ok=True)
for filename in ("index.html", "login.html", "dashboard.html", "studio.css", "studio.js", "app.js", "site.css", "university.css", "style.css", "core.mjs", "sw.js", "manifest.webmanifest", "icon.svg"):
    source = root / filename
    if source.is_file():
        copy2(source, output / filename)
for source in (root / "docs").iterdir():
    if source.suffix in {".html", ".md", ".json", ".pdf", ".png", ".jpg", ".svg"} or source.name == "presentation.css":
        copy2(source, output / "docs" / source.name)
(output / "campus").mkdir(exist_ok=True)
for name in ("console.html", "console.css", "console.mjs", "scene.mjs", "sim.mjs", "university.mjs"):
    copy2(root / "campus" / name, output / "campus" / name)
copytree(root / "university", output / "university", dirs_exist_ok=True)
copytree(root / "topology", output / "topology", dirs_exist_ok=True)
