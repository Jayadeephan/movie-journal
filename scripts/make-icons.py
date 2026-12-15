"""Draws the placeholder app icon (a ticket on maroon). Final art comes later.
Run: python3 scripts/make-icons.py"""
from PIL import Image, ImageDraw

MAROON, PAPER, CORAL = (42, 13, 18), (251, 243, 230), (255, 138, 107)

def icon(size, pad_ratio):
    im = Image.new('RGB', (size, size), MAROON)
    d = ImageDraw.Draw(im)
    pad = int(size * pad_ratio)
    w, h = size - 2 * pad, int((size - 2 * pad) * 0.56)
    x0, y0 = pad, (size - h) // 2
    r = int(h * 0.12)
    stub = x0 + int(w * 0.68)
    d.rounded_rectangle([x0, y0, stub, y0 + h], r, fill=PAPER)
    d.rounded_rectangle([stub, y0, x0 + w, y0 + h], r, fill=CORAL)
    d.rectangle([stub - r, y0, stub + r, y0 + h], fill=PAPER)
    d.rectangle([stub, y0, stub + r, y0 + h], fill=CORAL)
    notch = int(h * 0.1)
    for cy in (y0, y0 + h):
        d.ellipse([stub - notch, cy - notch, stub + notch, cy + notch], fill=MAROON)
    dash = max(2, size // 64)
    for y in range(y0 + notch * 2, y0 + h - notch * 2, dash * 3):
        d.rectangle([stub - dash // 2, y, stub + dash // 2, y + dash * 2], fill=MAROON)
    lines = [0.3, 0.5, 0.7]
    for i, k in enumerate(lines):
        ly = y0 + int(h * k)
        d.rounded_rectangle([x0 + int(w * 0.08), ly - dash, x0 + int(w * (0.55 if i else 0.48)), ly + dash], dash, fill=(107, 58, 64))
    return im

for name, size, pad in [('icon-192.png', 192, .14), ('icon-512.png', 512, .14), ('maskable-512.png', 512, .22), ('apple-touch-180.png', 180, .14)]:
    icon(size, pad).save(f'public/icons/{name}')
icon(64, .1).save('public/favicon.png')
print('ok')
