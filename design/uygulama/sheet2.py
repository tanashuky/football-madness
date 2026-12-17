# Kontak sayfası: python3 sheet2.py <önek> <id,id,...> <sütun> <ölçek> <çıktı>   (shots2/ klasöründen)
import sys
from PIL import Image, ImageDraw, ImageFont
pre, ids, cols, scale, out = sys.argv[1], sys.argv[2].split(','), int(sys.argv[3]), float(sys.argv[4]), sys.argv[5]
ims = []
for n in ids:
    try: im = Image.open(f'shots2/{pre}-{n}.png').convert('RGB')
    except Exception: continue
    ims.append((n, im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)))
gap, lab = 10, 18
w = max(im.width for _, im in ims); h = max(im.height for _, im in ims)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (w + gap) + gap, rows * (h + gap + lab) + gap), (58, 58, 64)); d = ImageDraw.Draw(sheet)
try: f = ImageFont.truetype('/home/claude/google/fonts/ofl/barlow/Barlow-SemiBold.ttf', 14)
except Exception: f = ImageFont.load_default()
for i, (n, im) in enumerate(ims):
    x = gap + (i % cols) * (w + gap); y = gap + (i // cols) * (h + gap + lab)
    d.text((x, y), n, fill=(235, 235, 235), font=f); sheet.paste(im, (x, y + lab))
sheet.save(out); print(out, sheet.size)
