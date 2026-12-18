"""Shrinks the Export menu's sample page pictures into public/export-kits/<kit>/<shape>/pNN.webp.

  python scripts/shrink-export-kit-samples.py <folder holding <kit>/sample/{16x9,a4p}> [<folder to write <kit>/{16x9,a4p} into, default public/export-kits>]

16:9 pages are drawn 1000 px wide and A4 pages 640 px wide (the menu never shows them larger). Needs Pillow."""
import sys
from pathlib import Path
from PIL import Image

WIDTH = {"16x9": 1000, "a4p": 640}
KITS = ["toolbook", "foundry", "fieldwork", "daybook"]
src = Path(sys.argv[1])
out_root = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / "public" / "export-kits"
total = 0
for kit in KITS:
    for shape, w in WIDTH.items():
        dest = out_root / kit / shape
        dest.mkdir(parents=True, exist_ok=True)
        for f in sorted((src / kit / "sample" / shape).glob("p*.webp")):
            im = Image.open(f).convert("RGB")
            im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
            target = dest / f.name
            im.save(target, "WEBP", quality=72, method=6)
            total += target.stat().st_size
print(f"{total / 1024 / 1024:.1f} MB")
