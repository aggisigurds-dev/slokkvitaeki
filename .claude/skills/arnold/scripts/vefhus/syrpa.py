import sys
from PIL import Image
# python syrpa.py <út> <dálkar> <skrár…>
ut,d,L=sys.argv[1],int(sys.argv[2]),[Image.open(f).convert('RGBA') for f in sys.argv[3:]]; b=max(i.width for i in L); h=max(i.height for i in L); W=Image.new('RGBA',(d*b,-(-len(L)//d)*h),(19,48,76,255))
for k,i in enumerate(L): W.alpha_composite(i,((k%d)*b,(k//d)*h))
W.convert('RGB').save(ut,quality=88); print(W.size)
