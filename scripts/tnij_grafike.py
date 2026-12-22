"""Tnie arkusze z zrodla/ na przezroczyste obrazki w public/art/. Uruchom: npm run art"""
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance

R = Path(__file__).resolve().parent.parent
SRC, OUT = R / 'zrodla', R / 'public' / 'art'
SIZE = 288
chain = lambda c: [f'{c}{i}' for i in range(1, 9)]
SHEETS = {
    'natura': chain('n') + ['gen-n', 'd1', 'd2', 'd3'],
    'osada': chain('o') + ['gen-o', 'd4', 'd5', 'd6'],
    'farma': chain('g') + ['gen-g', 'd7', 'd8', 'd9'],
    'zamki': chain('a') + ['gen-a', 'd10', 'd11', 'd12'],
    'ikony': ['i-gold', 'i-wood', 'i-stone', 'i-crystal', 'i-chest', 'i-kingdom', 'i-quest', 'i-book', 'i-bag', 'i-gear', 'i-star', 'i-cloud'],
}
GROW = {1: .74, 2: .82, 3: .88, 4: .94}

def grow(m):
    o = m.copy()
    o[1:] |= m[:-1]; o[:-1] |= m[1:]; o[:, 1:] |= m[:, :-1]; o[:, :-1] |= m[:, 1:]
    return o

def key(im):
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g
    bg = m > 150
    near = bg.copy()
    for _ in range(26):                      # poświata i krawędzie przylegające do tła
        near = grow(near) & (m > 14) | near
    al = np.where(near, 1 - np.clip(m / 235, 0, 1), 1.0)
    al = np.where(al < .06, 0, al)
    s = np.maximum(al, .08)[..., None]
    rgb = (a - (1 - al[..., None]) * np.array([252, 2, 250])) / s
    rgb = np.clip(rgb, 0, 255)
    lim = rgb[..., 1] + 18                   # resztki różu na krawędzi
    edge = near & (np.minimum(rgb[..., 0], rgb[..., 2]) > lim)
    rgb[..., 2] = np.where(edge, np.minimum(rgb[..., 2], lim), rgb[..., 2])
    return np.dstack([rgb, al * 255]).astype(np.uint8)

def label(mask):
    h, w = mask.shape; lab = np.zeros((h, w), int); n = 0
    for y, x in zip(*np.nonzero(mask)):
        if lab[y, x]: continue
        n += 1; st = [(y, x)]; lab[y, x] = n
        while st:
            cy, cx = st.pop()
            for ny, nx in ((cy+1,cx),(cy-1,cx),(cy,cx+1),(cy,cx-1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not lab[ny, nx]:
                    lab[ny, nx] = n; st.append((ny, nx))
    return lab, n

def sheet(name):
    im = key(Image.open(SRC / f'{name}.png')); h, w = im.shape[:2]; F = 4
    if name == 'natura': im[412:417, 1340:, 3] = 0   # stara jabłoń i drzewo świata prawie się stykają
    small = im[:h//F*F, :w//F*F, 3].reshape(h//F, F, w//F, F).max((1, 3)) > 40
    lab, n = label(small); cell = np.full(n + 1, -1)
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i)
        if len(ys) < 3: continue
        cell[i] = min(2, int(ys.mean() * F / h * 3)) * 4 + min(3, int(xs.mean() * F / w * 4))
    who = np.kron(cell[lab], np.ones((F, F), int))
    who = np.where(np.kron(lab, np.ones((F, F), int)) > 0, who, -1)
    for k, nm in enumerate(SHEETS[name]):
        o = im[:who.shape[0], :who.shape[1]].copy(); o[..., 3] = np.where(who == k, o[..., 3], 0)
        img = Image.fromarray(o); img = img.crop(img.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox())
        s = .97 * (GROW.get(int(nm[1:]), 1) if nm[0] in 'noga' and nm[1:].isdigit() else 1)
        f = SIZE * s / max(img.size); img = img.resize((round(img.width * f), round(img.height * f)), Image.LANCZOS)
        c = Image.new('RGBA', (SIZE, SIZE))
        c.paste(img, ((SIZE - img.width) // 2, (SIZE - img.height) // 2 if nm[1] == '-' or name == 'ikony' else SIZE - img.height - 4))
        c.save(OUT / f'{nm}.webp', quality=88, method=5)

def maps():
    m = Image.open(SRC / 'mapa.png').convert('RGB'); m.save(OUT / 'mapa.webp', quality=88, method=5)
    b = m.crop((420, 1290, 870, 1792)).resize((540, 602), Image.LANCZOS).filter(ImageFilter.GaussianBlur(9))
    ImageEnhance.Brightness(b).enhance(.86).save(OUT / 'tlo.webp', quality=80)

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(5) as ex: list(ex.map(sheet, SHEETS))
    maps()
    ic = R / 'public' / 'icons'; ic.mkdir(exist_ok=True)
    src = Image.open(SRC / 'mapa.png').convert('RGB').crop((520, 1440, 900, 1820 - 40)).resize((512, 512), Image.LANCZOS)
    a5 = Image.open(OUT / 'a5.webp').resize((430, 430), Image.LANCZOS); src.paste(a5, (41, 36), a5)
    for s in (192, 512): src.resize((s, s), Image.LANCZOS).save(ic / f'icon-{s}.png')
    tiles = sorted(p for p in OUT.glob('*.webp') if p.stem not in ('mapa', 'tlo'))
    P = Image.new('RGB', (12 * 130, 5 * 130), (92, 140, 70))
    for i, p in enumerate(tiles):
        t = Image.open(p).convert('RGBA').resize((126, 126), Image.LANCZOS); P.paste(t, (i % 12 * 130, i // 12 * 130), t)
    P.save(R / 'zrodla' / 'podglad.png')
    print(len(tiles), 'obrazków', sum(p.stat().st_size for p in OUT.glob('*')) // 1024, 'KB')
