"""WebP copies of every photo in public/photos, for srcset, in public/photos/sized/: 240, 480, 960 and 1440 px wide (only
the widths below the original's), and one at the original's own width when that comes out smaller than the JPEG. Writes
src/lib/photo-sizes.ts, which tells the app which copies each photo has and how wide the original is. Run it after adding
or changing a photo:

    python3 scripts/photos/variants.py

Needs Pillow with WebP (pip install pillow).
"""
import glob
import os

from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
PHOTOS = os.path.join(ROOT, 'public', 'photos')
OUT = os.path.join(PHOTOS, 'sized')
# Smaller copies take a little more compression: their detail is finer than the eye resolves at that size.
WIDTHS = {240: 72, 480: 76, 960: 78, 1440: 80}
# The full-size copy is only picked by dense screens (a phone at 3x, a retina panel), where pixels are too small to show
# the extra compression.
FULL_QUALITY = 75

os.makedirs(OUT, exist_ok=True)
sizes = {}
kept = set()
for path in sorted(glob.glob(os.path.join(PHOTOS, '*.jpg'))):
    name = os.path.basename(path)
    stem = name[: -len('.jpg')]
    im = Image.open(path).convert('RGB')
    widths = []
    for w, quality in WIDTHS.items():
        if w >= im.width:
            continue
        out = os.path.join(OUT, f'{stem}-{w}.webp')
        kept.add(os.path.basename(out))
        if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(path):
            small = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
            small.save(out, 'WEBP', quality=quality, method=6)
        widths.append(w)
    # A copy at full size too, so a dense phone screen that needs every pixel still gets WebP. Kept only if it saves a tenth.
    out = os.path.join(OUT, f'{stem}-{im.width}.webp')
    if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(path):
        im.save(out, 'WEBP', quality=FULL_QUALITY, method=6)
    if os.path.getsize(out) < os.path.getsize(path) * 0.9:
        kept.add(os.path.basename(out))
        widths.append(im.width)
    sizes[name] = {'w': im.width, 'widths': widths}

for old in os.listdir(OUT):
    if old not in kept:
        os.remove(os.path.join(OUT, old))

lines = [f"  '{name}': {{ w: {s['w']}, widths: [{', '.join(map(str, s['widths']))}] }}," for name, s in sizes.items()]
with open(os.path.join(ROOT, 'src', 'lib', 'photo-sizes.ts'), 'w') as f:
    f.write(
        '/** Written by scripts/photos/variants.py: each photo\'s width, and the widths of its WebP copies in photos/sized/. */\n'
        'export const PHOTO_SIZES: Record<string, { w: number; widths: number[] }> = {\n' + '\n'.join(lines) + '\n};\n'
    )
total = sum(os.path.getsize(os.path.join(OUT, n)) for n in os.listdir(OUT))
print(f'{len(sizes)} photos, {len(kept)} copies, {total // 1024} KB')
