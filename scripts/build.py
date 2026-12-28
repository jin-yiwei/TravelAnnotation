"""Assemble one browser script and inline all local dependencies."""
import base64
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
PARTS = ("core", "state", "terrain", "route", "drawing", "render", "controls", "export", "startup")


def read(name):
    return (ROOT / name).read_text(encoding="utf-8")


def embed(match):
    name = match[1]
    if name.endswith(".zlib"):
        return base64.b64encode((ROOT / name).read_bytes()).decode()
    return read(name)


def main():
    scripts = "\n".join(read(f"src/{part}.js") for part in PARTS)
    if "--js" in sys.argv:
        sys.stdout.buffer.write(scripts.encode())
        return
    page = read("src/index.html").replace("@@APP@@", scripts)
    page = re.sub(r"@@([a-zA-Z0-9/_.-]+)@@", embed, page)
    if re.search(r"@@[a-zA-Z0-9/_.-]+@@", page):
        raise ValueError("Unresolved asset reference")
    out = ROOT / "dist/TravelAnnotation.html"
    out.parent.mkdir(exist_ok=True)
    out.write_bytes(page.encode())
    print(out)


if __name__ == "__main__":
    main()
