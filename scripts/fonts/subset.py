"""Splits each Inter font in scripts/fonts/source into two files in public/fonts: the Latin letters, punctuation and
symbols the app's text uses (about a quarter of the size, loaded on every page), and everything else the font
covers, which a browser only downloads when a page shows one of those characters, such as a place name in another
script. src/styles/fonts.css gives each file its unicode-range. Run it after changing the fonts:

    python3 scripts/fonts/subset.py

Needs fonttools and brotli (pip install fonttools brotli).
"""
import glob
import os

from fontTools import subset
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'fonts')
# Keep in step with the unicode-range in src/styles/fonts.css.
CORE = [(0x0000, 0x00FF), (0x0131, 0x0131), (0x0152, 0x0153), (0x02BB, 0x02BC), (0x02C6, 0x02C6), (0x02DA, 0x02DA), (0x02DC, 0x02DC),
        (0x2000, 0x206F), (0x2074, 0x2074), (0x20AC, 0x20AC), (0x2122, 0x2122), (0x2190, 0x2199), (0x2212, 0x2212), (0x2215, 0x2215),
        (0x25B2, 0x25B2), (0x25BC, 0x25BC)]
core = {c for a, b in CORE for c in range(a, b + 1)}


def write(src, unicodes, out):
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['*']  # tabular figures, kerning and the rest stay
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    font = TTFont(src)
    s = subset.Subsetter(opts)
    s.populate(unicodes=sorted(unicodes))
    s.subset(font)
    font.flavor = 'woff2'
    font.save(out)


for src in sorted(glob.glob(os.path.join(HERE, 'source', '*.woff2'))):
    name = os.path.basename(src)[: -len('.woff2')]
    covered = set(TTFont(src).getBestCmap())
    write(src, covered & core, os.path.join(OUT, f'{name}.woff2'))
    write(src, covered - core, os.path.join(OUT, f'{name}-ext.woff2'))
    sizes = [os.path.getsize(p) // 1024 for p in (src, os.path.join(OUT, f'{name}.woff2'), os.path.join(OUT, f'{name}-ext.woff2'))]
    print(f'{name}: {sizes[0]} KB -> {sizes[1]} KB, plus {sizes[2]} KB on demand')
