#!/usr/bin/env python3
"""Reduz as fotos pesadas de jogador: lado menor até 480 px, mesma proporção, WebP.
Uso: python3 scripts/shrink-licensed-photos.py   (precisa do Pillow; rodar de novo não muda nada)"""
import json, os
from PIL import Image, ImageOps

MANIFEST = 'src/lib/data/licensed-images.json'
SIDE = 480
raw = open(MANIFEST, encoding='utf-8').read()
moved, before, after = {}, 0, 0
for file in sorted({e['file'] for e in json.loads(raw)['entries'] if e['kind'] == 'player'}):
    src = f'static/{file}'
    base, ext = os.path.splitext(file)
    size = os.path.getsize(src)
    if ext == '.webp' or size <= 16_000:
        continue
    out = f'{base}.webp'
    if os.path.exists(f'static/{out}'):
        out = f'{base}-geral.webp'
    image = ImageOps.exif_transpose(Image.open(src))
    image = image.convert('RGBA' if image.mode in ('RGBA', 'LA', 'P') else 'RGB')
    scale = min(1, SIDE / min(image.size))
    image = image.resize((round(image.width * scale), round(image.height * scale)), Image.LANCZOS)
    image.save(f'static/{out}', 'WEBP', quality=80, method=6)
    moved[file] = out
    before += size
    after += os.path.getsize(f'static/{out}')
for old, new in moved.items():
    raw = raw.replace(f'"{old}"', f'"{new}"')
open(MANIFEST, 'w', encoding='utf-8').write(raw)
for old in moved:
    os.remove(f'static/{old}')
print(f'{len(moved)} fotos: {before / 1e6:.1f} MB -> {after / 1e6:.1f} MB')
