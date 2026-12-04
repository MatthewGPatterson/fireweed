"""Contact sheets of the photo candidates: one per meadow, numbered, with each photo's source and licence.

    python3 scripts/photos/sheets.py out sheets
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageOps

src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
cands = json.load(open(os.path.join(src, 'candidates.json')))
W, H, COLS, LABEL = 240, 170, 7, 30
for meadow, items in cands.items():
    if not items:
        continue
    rows = (len(items) + COLS - 1) // COLS
    sheet = Image.new('RGB', (COLS * W, rows * (H + LABEL)), (245, 242, 236))
    d = ImageDraw.Draw(sheet)
    for i, c in enumerate(items):
        x, y = (i % COLS) * W, (i // COLS) * (H + LABEL)
        try:
            im = ImageOps.fit(Image.open(os.path.join(src, c['file'])).convert('RGB'), (W - 6, H - 6))
            sheet.paste(im, (x + 3, y + 3))
        except Exception as e:
            d.text((x + 8, y + 70), f'unreadable: {e}'[:40], fill='red')
        tag = 'COM' if c['source'] == 'commons' else 'iNat'
        d.text((x + 4, y + H + 2), f"{i + 1:02d} {tag} {c['licence'][:12]} {c.get('width', 0)}x{c.get('height', 0)}", fill='black')
        d.text((x + 4, y + H + 15), c['title'][:38], fill=(90, 90, 90))
    sheet.save(os.path.join(dst, f'{meadow}.jpg'), quality=80)
print(f'{len(cands)} sheets')
