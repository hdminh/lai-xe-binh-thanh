#!/usr/bin/env python3
"""Ghép ảnh cho người MakeHuman: python3 -I tools/nguoi-that.py (chạy sau tools/nguoi-that.mjs)  ->  game/data/nguoi/

Đọc tools/.tam/makehuman/anh.json (mảnh uv nào nằm ở đâu), cắt từ ảnh gốc 2048 rồi xếp vào một tấm 1024 cho mỗi người.
  <ten>.webp, <ten>-nho.webp   màu, kênh trong suốt dùng cho tóc, lông mày
  <ten>-noi.jpg                pháp tuyến của quần áo, giày (R, G), 512 điểm
  bang.json                    độ sáng trung bình của tóc, áo, quần (để nhuộm màu áo quần mà vẫn giữ nếp vải, vết bạc)
Logo in trên áo mẫu được vá bằng vải trơn ở lưng áo.
"""
import json
import os
import site
import sys

sys.path.append(site.getusersitepackages())
from PIL import Image, ImageDraw, ImageFilter  # noqa: E402

G = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V, R = os.path.join(G, 'tools/.tam/makehuman'), os.path.join(G, 'game/data/nguoi')
# ảnh -> [vùng logo x, y, rộng, cao (0..1)], lấy vải ở cách bao xa
LOGO = {'male_casualsuit02': [((.545, .165, .19, .17), (-.40, 0))], 'male_casualsuit04': [((.545, .165, .19, .17), (-.40, 0))], 'male_casualsuit06': [((.56, .155, .30, .12), (0, .13)), ((.245, .125, .14, .08), (0, .11))],
        'female_casualsuit01': [((.80, .235, .19, .21), (-.49, 0))], 'female_casualsuit02': [((.785, .235, .19, .21), (-.49, 0))]}
KHO = {}


def anh(tex, noi=False):
    k = (tex, noi)
    if k in KHO:
        return KHO[k]
    f = os.path.join(V, 'goi', tex)
    if noi:
        f += '_normal.png'
        a = Image.open(f).convert('RGB') if os.path.exists(f) and not tex.startswith('hair') else None
    elif tex.startswith('skins/'):
        a = Image.open(f).convert('RGB')
        W, H = a.size  # che hẳn vùng kín và đầu ngực trong ảnh gốc bằng màu da quanh đó: game không dùng tới nhưng ảnh nằm trong repo công khai
        for x0, y0, x1, y1 in ((.24, .60, .52, .90), (.12, .22, .56, .42)):
            b = [int(v * k) for v, k in zip((x0, y0, x1, y1), (W, H, W, H))]
            v = a.crop(b)
            m = Image.new('L', v.size, 0)
            ImageDraw.Draw(m).rounded_rectangle((24, 24, v.width - 25, v.height - 25), 50, fill=255)
            a.paste(v.resize((1, 1), Image.BOX).resize(v.size), b[:2], m.filter(ImageFilter.GaussianBlur(14)))
        a = a.convert('RGBA')
    elif tex.startswith('eyes/'):
        a = Image.open(os.path.join(V, 'goi/eyes/materials/brown_eye.png')).convert('RGB').convert('RGBA')
    else:
        a = Image.open(f + ('.png' if tex.startswith('eye') else '_diffuse.png')).convert('RGBA')
        ten = tex.split('/')[-1]
        if tex.startswith('clothes/'):
            a = a.convert('RGB').convert('RGBA')
        for (x, y, w, h), (d, dy) in LOGO.get(ten, []):
            W, H = a.size
            b = [int((x - w / 2) * W), int((y - h / 2) * H), int((x + w / 2) * W), int((y + h / 2) * H)]
            va = a.crop((b[0] + int(d * W), b[1] + int(dy * H), b[2] + int(d * W), b[3] + int(dy * H)))
            m = Image.new('L', va.size, 0)
            ImageDraw.Draw(m).rounded_rectangle((26, 26, va.width - 27, va.height - 27), 60, fill=255)
            a.paste(va, b[:2], m.filter(ImageFilter.GaussianBlur(12)))
    KHO[k] = a
    return a


def lin(v):
    v /= 255
    return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4


LIN = [lin(i) for i in range(256)]
os.makedirs(R, exist_ok=True)
J = json.load(open(os.path.join(V, 'anh.json')))
CO, bang = J['CO'], {}
for S in J['anh']:
    c, n = Image.new('RGBA', (CO, CO), (0, 0, 0, 0)), Image.new('RGB', (CO, CO), (128, 128, 255))
    for g in S['G']:
        a = anh(g['tex'])
        x, y, w, h = g['d']
        W, H = a.size
        ex, ey = 2 / w * (g['s'][2] - g['s'][0]), 2 / h * (g['s'][3] - g['s'][1])  # nới mép 2 điểm cho mip khỏi lem
        q = [(g['s'][0] - ex) * W, (g['s'][1] - ey) * H, (g['s'][2] + ex) * W, (g['s'][3] + ey) * H]
        m = a.resize((w + 4, h + 4), Image.LANCZOS if (q[2] - q[0]) > w else Image.BICUBIC, box=[max(0, q[0]), max(0, q[1]), min(W, q[2]), min(H, q[3])])
        c.paste(m, (x - 2, y - 2))
        b = anh(g['tex'], True)
        if b:
            k = b.width / W
            n.paste(b.resize((w + 4, h + 4), Image.BOX, box=[max(0, q[0] * k), max(0, q[1] * k), min(b.width, q[2] * k), min(b.height, q[3] * k)]), (x - 2, y - 2))
    # điểm trong suốt mang màu tóc trung bình để mép tóc không viền đen
    nen = c.convert('RGB').filter(ImageFilter.GaussianBlur(3))
    k = c.getchannel('A')
    mau = Image.composite(c.convert('RGB'), nen, k.point(lambda v: 255 if v > 40 else 0))
    c = Image.merge('RGBA', (*mau.split(), k))
    c.save(os.path.join(R, S['ten'] + '.webp'), quality=88, method=5, exact=True)
    c.resize((CO // 2, CO // 2), Image.BOX).save(os.path.join(R, S['ten'] + '-nho.webp'), quality=82, method=5, exact=True)
    n.resize((CO // 2, CO // 2), Image.BOX).save(os.path.join(R, S['ten'] + '-noi.jpg'), quality=84, subsampling=0, optimize=True)
    bang[S['ten']] = {}
    for mt, L in S['mau'].items():  # lấy mẫu ở giữa các tam giác nên không dính nền ảnh
        P = [c.getpixel((min(CO - 1, int(u * CO)), min(CO - 1, int((1 - v) * CO)))) for u, v in L]
        P = [LIN[p[0]] * .3 + LIN[p[1]] * .6 + LIN[p[2]] * .1 for p in P if p[3] > 120]
        bang[S['ten']][mt] = round(sum(P) / max(1, len(P)), 4)
json.dump(bang, open(os.path.join(R, 'bang.json'), 'w'), separators=(',', ':'))
print(json.dumps(bang, indent=0)[:900])
print(sum(os.path.getsize(os.path.join(R, f)) for f in os.listdir(R)) // 1024, 'KB', {f: os.path.getsize(os.path.join(R, f)) // 1024 for f in sorted(os.listdir(R))[:6]})
