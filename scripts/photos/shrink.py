"""Shrinks the downloaded originals in picked/ to at most 2,400 px on the long side, as <meadow>.jpg."""
import glob, os
from PIL import Image, ImageOps
for path in sorted(glob.glob('picked/*-original.*')):
    meadow = os.path.basename(path).split('-original.')[0]
    im = ImageOps.exif_transpose(Image.open(path)).convert('RGB')
    im.thumbnail((2400, 2400), Image.LANCZOS)
    im.save(f'picked/{meadow}.jpg', quality=92)
    os.remove(path)
    print(meadow, im.size)
