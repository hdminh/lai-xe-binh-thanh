#!/usr/bin/env python3
"""Gói ảnh chất liệu thật (CC0) cho game: python3 -I tools/chat.py  ->  game/data/chat/

Đầu vào: tools/.tam/anh-chat-lieu/<tên>/{mau,noi}.jpg (Poly Haven, 1K JPG: Diffuse, nor_gl) và LeafSet022, LeafSet024 (ambientCG, 1K-JPG,
giải nén vào thư mục ra/). Không nằm trong git; tải lại ở polyhaven.com/a/<tên> và ambientcg.com/a/<tên>.
Đầu ra:
  noi.jpg, noi-nho.jpg   xếp dọc các lớp theo thứ tự NOI: R, G là pháp tuyến, B là độ sáng so với vùng quanh (128 = trung bình)
  mau.jpg, mau-nho.jpg   xếp dọc các lớp theo thứ tự MAU: ảnh màu
  la.webp                16 chiếc lá có nền trong, mỗi ô 128 x 256, cuống ở dưới
Đổi thứ tự lớp thì sửa cả bảng CT, CM trong game/js/chat.js.
"""
import os
import site
import sys

sys.path.append(site.getusersitepackages())  # -I bỏ qua thư viện cài riêng cho người dùng
from PIL import Image, ImageFilter  # noqa: E402

G = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V, R = os.path.join(G, 'tools/.tam/anh-chat-lieu'), os.path.join(G, 'game/data/chat')
NOI = ['denim_fabric_04', 'cotton_jersey', 'waffle_pique_cotton', 'stretch_poplin', 'brown_leather', 'corrugated_iron_02', 'tree_bark_03', 'bark_brown_02',
       'asphalt_02', 'concrete_floor_02', 'brick_pavement_03', 'terracotta_floor_tiles', 'leafy_grass', 'concrete_wall_003', 'painted_plaster_wall']
MAU = ['tree_bark_03', 'bark_brown_02', 'asphalt_02', 'concrete_floor_02', 'brick_pavement_03', 'terracotta_floor_tiles', 'leafy_grass', 'concrete_wall_003']
S = 512


def mo(ten, tep):
    return Image.open(os.path.join(V, ten, tep)).convert('RGB').resize((S, S), Image.BOX)


def phang(im, r):
    """Độ sáng chia cho vùng quanh bán kính r, để lát lại nhiều lần không lộ mảng lặp."""
    a = im.convert('L')
    t = Image.new('L', (S * 2, S * 2))
    for x in (-S // 2, S // 2, S * 3 // 2):
        for y in (-S // 2, S // 2, S * 3 // 2):
            t.paste(a, (x, y))
    b = t.filter(ImageFilter.GaussianBlur(r)).crop((S // 2, S // 2, S // 2 + S, S // 2 + S))
    return Image.frombytes('L', (S, S), bytes(min(255, max(0, round(128 * p / max(q, 1)))) for p, q in zip(a.tobytes(), b.tobytes())))


def la():
    """Cắt từng chiếc lá theo ảnh độ đục, dựng thẳng, cuống xuống dưới."""
    o = []
    for ten in ('LeafSet022', 'LeafSet024'):
        c, m = (Image.open(os.path.join(V, ten, 'ra', f'{ten}_1K-JPG_{k}.jpg')) for k in ('Color', 'Opacity'))
        c, m = c.convert('RGB'), m.convert('L')
        n = 256
        d = m.resize((n, n), Image.BOX).tobytes()
        thay, o1 = set(), []
        for i in range(n * n):
            if d[i] < 90 or i in thay:
                continue
            q, k = [i], []
            thay.add(i)
            while q:
                p = q.pop()
                k.append(p)
                x, y = p % n, p // n
                for a, b in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= a < n and 0 <= b < n and d[b * n + a] >= 90 and b * n + a not in thay:
                        thay.add(b * n + a)
                        q.append(b * n + a)
            if len(k) > 250:
                X, Y = [p % n for p in k], [p // n for p in k]
                f = c.width / n
                o1.append([int(v * f) for v in (min(X) - 1, min(Y) - 1, max(X) + 2, max(Y) + 2)])
        print(ten, len(o1), 'chiec')
        for h in sorted(o1, key=lambda h: (h[1] // 200, h[0]))[:9 if ten.endswith('24') else 7]:
            a = c.crop(h)
            a.putalpha(m.crop(h))
            if a.width > a.height:
                a = a.rotate(90, expand=True)
            a.thumbnail((124, 252), Image.LANCZOS)
            t = Image.new('RGBA', (128, 256))
            t.paste(a, ((128 - a.width) // 2, 254 - a.height))
            o.append(t)
    s = Image.new('RGBA', (128 * 8, 256 * 2))
    for i, t in enumerate(o[:16]):
        s.paste(t, (128 * (i % 8), 256 * (i // 8)))
    s.save(os.path.join(R, 'la.webp'), quality=86, method=6)


os.makedirs(R, exist_ok=True)
a = Image.new('RGB', (S, S * len(NOI)))
for i, ten in enumerate(NOI):
    x, y, _ = mo(ten, 'noi.jpg').split()
    a.paste(Image.merge('RGB', (x, y, phang(mo(ten, 'mau.jpg'), 60 if i < 6 else 90))), (0, S * i))
b = Image.new('RGB', (S, S * len(MAU)))
for i, ten in enumerate(MAU):
    b.paste(mo(ten, 'mau.jpg'), (0, S * i))
a.save(os.path.join(R, 'noi.jpg'), quality=84, subsampling=0, optimize=True)
b.save(os.path.join(R, 'mau.jpg'), quality=80, optimize=True)
a.resize((S // 2, S // 2 * len(NOI)), Image.BOX).save(os.path.join(R, 'noi-nho.jpg'), quality=82, subsampling=0, optimize=True)
b.resize((S // 2, S // 2 * len(MAU)), Image.BOX).save(os.path.join(R, 'mau-nho.jpg'), quality=78, optimize=True)
la()
for f in sorted(os.listdir(R)):
    print(f, round(os.path.getsize(os.path.join(R, f)) / 1024), 'KB')
