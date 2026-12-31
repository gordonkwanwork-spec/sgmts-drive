"""Extract the map frames from TPB Papers 11083 and 11082 at 5000px."""
from pathlib import Path
import json
import subprocess
import sys
import tempfile

from PIL import Image, ImageDraw

source = Path(sys.argv[1] if len(sys.argv) > 1 else "../landsd-pilot/tpb-2026-11-27")
out = Path("public/lots/tpb")
out.mkdir(parents=True, exist_ok=True)

# Printed HK1980 grid references, measured in the 5000px Poppler renders.
plans = [
    ("hsk-4a", "S/HSK/4A", (208, 204, 3325, 3735),
     (236.5, 814500, 3298.5, 819500), (391.5, 836500, 3453.5, 831500)),
    ("lfs-c", "S/LFS/C", (42, 42, 4959, 3167),
     (1577.5, 815500, 1316.5, 815000), (205.5, 839000, 3069.5, 833500)),
]
metadata = {}
with tempfile.TemporaryDirectory() as tmp:
    for name, plan, crop, (x, e, x2, e2), (y, n, y2, n2) in plans:
        render = str(Path(tmp) / name)
        subprocess.run(["pdftoppm", "-scale-to", "5000", "-singlefile", "-png",
                        str(source / f"{name}.pdf"), render], check=True)
        im = Image.open(render + ".png").convert("L")
        if name == "lfs-c":
            # The printed legend occupies an offshore corner, outside the mapped scheme.
            ImageDraw.Draw(im).rectangle((42, 42, 1370, 1376), fill=255)
        im.crop(crop).save(out / f"{name}.webp", quality=90, method=6)
        mx, mz = (e2 - e) / (x2 - x), (n - n2) / (y2 - y)
        metadata[name] = {"plan": plan, "west": e + (crop[0] - x) * mx,
                          "north": n - (crop[1] - y) * mz, "mx": mx, "mz": mz}
(out / "index.json").write_text(json.dumps(metadata, indent=2) + "\n")
