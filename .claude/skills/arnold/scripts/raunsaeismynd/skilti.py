"""Skilti úr merki: merkið stækkað með skarpri brún á hvítan flöt. python -I -X utf8 skilti.py <merki.png> <út.png> [undirlína]"""
import sys; sys.path.insert(0,'C:/projects/3d-safn/_vinna/pip')
from PIL import Image, ImageDraw, ImageFont, ImageChops, ImageFilter
inn, ut, lina = sys.argv[1], sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else '')
m = Image.open(inn).convert('RGBA'); b = Image.new('RGB', m.size, 'white'); b.paste(m, (0, 0), m); b = b.crop((30, 6, 322, 66))      # orðmerkið sjálft; undirlínan er gölluð í skránni þeirra
K = 8; S = b.resize((b.width * K, b.height * K), Image.BICUBIC).filter(ImageFilter.GaussianBlur(K * .35))
S = S.point([max(0, min(255, int((i / 255 - .5) * 5 * 255 + 127))) for i in range(256)] * 3)
W, H = S.width + 340, S.height + 430; F = Image.new('RGB', (W, H), 'white'); F.paste(S, (170, 110)); d = ImageDraw.Draw(F)
if lina:
    f = ImageFont.truetype('C:/Windows/Fonts/seguisb.ttf', 150); w = d.textlength(lina, font=f); d.text(((W - w) / 2, S.height + 135), lina, font=f, fill=(35, 32, 33))
F.save(ut); print(F.size)
