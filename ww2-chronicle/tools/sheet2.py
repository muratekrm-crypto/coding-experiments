# contact sheet from a glob with labels: python3 tools/sheet2.py "glob" out.png [cols] [width]
import sys, glob, os
from PIL import Image, ImageDraw
pat, out = sys.argv[1], sys.argv[2]
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 3
w = int(sys.argv[4]) if len(sys.argv) > 4 else 560
files = sorted(glob.glob(pat))
if not files:
    sys.exit('no files')
ims = [Image.open(f).convert('RGB') for f in files]
h = int(w * ims[0].height / ims[0].width)
rows = (len(ims) + cols - 1) // cols
S = Image.new('RGB', (cols * w + (cols - 1) * 6, rows * (h + 16) + (rows - 1) * 6), (40, 40, 40))
D = ImageDraw.Draw(S)
for i, (f, im) in enumerate(zip(files, ims)):
    x, y = (i % cols) * (w + 6), (i // cols) * (h + 22)
    S.paste(im.resize((w, h), Image.LANCZOS), (x, y + 16))
    D.text((x + 4, y + 2), os.path.basename(f)[:-4], fill=(230, 220, 190))
S.save(out)
print(out, S.size, len(files))
