import sys
from PIL import Image
for n in sys.argv[1:]:
    a=Image.open(f'ut/{n}.png').convert('RGBA'); b=Image.new('RGBA',a.size,(19,48,76,255)); b.alpha_composite(a); b.convert('RGB').save(f'ut/{n}.jpg',quality=90); print(n,a.size)
