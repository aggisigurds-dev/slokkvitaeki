"""Setur merkingar á teiknaða mynd: python -I -X utf8 merkja.py <mynd.png> <merki.json> <út.png> ["Titill" "undirtitill"]"""
import json, sys; sys.path.insert(0, 'C:/projects/3d-safn/_vinna/pip')
from PIL import Image, ImageDraw, ImageFont
m, j, ut, *ti = sys.argv[1:]; I = Image.open(m).convert('RGB'); W, H = I.size; K = 2; L = Image.new('RGBA', (W * K, H * K)); d = ImageDraw.Draw(L)
F = lambda s, b=1: ImageFont.truetype('C:/Windows/Fonts/' + ('segoeuib.ttf' if b else 'seguisb.ttf'), int(s * W / 1600 * K))
f = F(23); p = 11 * W / 1600 * K
for q in json.load(open(j, encoding='utf8')):
    x, y = q['x'] * W * K, q['y'] * H * K; w = d.textlength(q['t'], font=f); cx = min(max(x + q['dx'] * W * K, w / 2 + 3 * p), W * K - w / 2 - 3 * p); cy = y + q['dy'] * H * K; h = 34 * W / 1600 * K
    d.line([(x, y), (cx, cy)], fill=(255, 255, 255, 255), width=int(3 * W / 1600 * K)); r = 6 * W / 1600 * K; d.ellipse([x - r, y - r, x + r, y + r], fill=(200, 20, 35, 255), outline=(255, 255, 255, 255), width=int(2 * W / 1600 * K))
    d.rounded_rectangle([cx - w / 2 - p, cy - h / 2, cx + w / 2 + p, cy + h / 2], radius=6 * K, fill=(16, 24, 38, 238)); d.text((cx, cy), q['t'], font=f, fill='white', anchor='mm')
if ti:
    a, b = F(30), F(20, 0); s = 28 * W / 1600 * K; w = max(d.textlength(ti[0], font=a), d.textlength(ti[1], font=b) if len(ti) > 1 else 0)
    d.rounded_rectangle([s, s, s * 2 + w, s + 92 * W / 1600 * K], radius=8 * K, fill=(16, 24, 38, 238)); d.text((s * 1.5, s + 12 * W / 1600 * K), ti[0], font=a, fill='white'); d.text((s * 1.5, s + 54 * W / 1600 * K), ti[1] if len(ti) > 1 else '', font=b, fill=(205, 214, 226))
I = I.convert('RGBA'); I.alpha_composite(L.resize((W, H), Image.LANCZOS)); I.convert('RGB').save(ut); print('MERKT', ut)
