"""Lädt CC0-Foto-Texturen von Poly Haven und macht daraus neutrale Detailkacheln (0.5 = unverändert)."""
import io, sys
from pathlib import Path
import numpy as np, requests
from PIL import Image
from scipy import ndimage
OUT = Path(__file__).resolve().parent.parent / "web" / "data" / "tex"
WANT = {  # Name im Spiel: (Poly-Haven-Kennung, Pixel)
    "asphalt": ("asphalt_04", 512), "pflaster": ("concrete_pavers_03", 512), "schotter": ("gravel_stones", 512), "kies": ("bicolour_gravel", 512),
    "putz": ("painted_plaster_wall", 512), "biber": ("clay_roof_tiles_03", 1024), "ziegel": ("roof_09", 1024), "quader": ("medieval_blocks_05", 1024),
    "bruchstein": ("old_stone_wall", 1024), "holz": ("brown_planks_03", 512), "gras": ("leafy_grass", 512), "erde": ("forest_ground_04", 512),
    "laub": ("forest_leaves_02", 512), "rinde": ("bark_brown_02", 512)}
H = {"User-Agent": "owen-in-3d hobby project (github.com/TheKeks/owen-in-3d)"}
OUT.mkdir(parents=True, exist_ok=True)
for name, (pid, px) in WANT.items():
    files = requests.get(f"https://api.polyhaven.com/files/{pid}", headers=H, timeout=60).json()
    kind = next(k for k in files if k.lower() in ("diffuse", "diff", "col_1", "col_01", "col1"))
    url = files[kind]["1k"]["jpg"]["url"]
    r = requests.get(url, headers=H, timeout=120); r.raise_for_status()
    img = Image.open(io.BytesIO(r.content)).convert("RGB").resize((px, px), Image.LANCZOS)
    a = np.asarray(img).astype(np.float32) / 255 + .02
    low = np.stack([ndimage.gaussian_filter(a[..., c], px / 5, mode="wrap") for c in range(3)], -1)
    d = a / low * .5
    g = d.mean(-1, keepdims=True); d = g + (d - g) * .6
    Image.fromarray((np.clip(d, 0, 1) * 255).astype(np.uint8)).save(OUT / f"{name}.jpg", quality=84)
    print(name, pid, kind, url, flush=True)
