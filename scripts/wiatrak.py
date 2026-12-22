"""Rozdziela wiatrak g6 na wieżę (g6b) i skrzydła (g6s), żeby skrzydła mogły się obracać na mapie."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
A = Path(__file__).resolve().parent.parent / 'public' / 'art'
HUB = (157, 102)
ARMS = [
    [(60,44),(66,39),(90,4),(97,4),(98,14),(117,37),(132,60),(140,79),(138,85),(153,94),(158,97),(152,106),(131,92),(66,51)],
    [(155,95),(167,78),(204,17),(211,13),(217,20),(240,51),(236,57),(231,58),(212,75),(186,91),(172,86),(170,85),(161,100)],
    [(160,97),(177,112),(236,148),(241,154),(236,159),(214,189),(209,187),(195,163),(182,144),(172,126),(175,119),(157,107)],
    [(151,106),(131,115),(127,121),(70,152),(63,157),(68,162),(95,187),(100,195),(105,190),(146,126),(159,108)]]
ROOF = [(142,46),(170,79),(191,109),(178,118),(155,122),(138,120),(110,119),(91,110),(105,92),(130,59)]
TOWER = [(99,117),(140,121),(155,123),(180,117),(186,158),(191,178),(191,201),(90,201),(94,178)]

def poly(p, size=288):
    m = Image.new('L', (size * 4,) * 2); ImageDraw.Draw(m).polygon([(x * 4 + 2, y * 4 + 2) for x, y in p], fill=255)
    return m.resize((size, size), Image.LANCZOS)

def main():
    im = Image.open(A / 'g6.webp').convert('RGBA'); a = np.asarray(im).astype(np.float32)
    m = Image.new('L', im.size)
    for p in ARMS: m.paste(255, mask=poly(p))
    ImageDraw.Draw(m).ellipse([HUB[0]-7, HUB[1]-7, HUB[0]+7, HUB[1]+7], fill=255)
    s = a.copy(); s[..., 3] *= np.asarray(m) / 255
    out = Image.new('RGBA', (232, 232)); out.paste(Image.fromarray(s.astype(np.uint8)), (116 - HUB[0], 116 - HUB[1])); out.save(A / 'g6s.webp', quality=90)
    hole = np.asarray(m.filter(ImageFilter.MaxFilter(5))) > 60; hole |= (np.hypot(*(np.indices(hole.shape)[::-1] - np.array(HUB)[:, None, None])) < 21)
    yy = np.indices(hole.shape)[0]; b = a.copy(); rng = np.random.default_rng(4)
    roof = np.asarray(poly(ROOF)) > 127; tower = (np.asarray(poly(TOWER)) > 127) & ~roof
    wide = np.asarray(m.filter(ImageFilter.MaxFilter(11))) > 60
    b[(hole | (wide & (yy < 172))) & ~roof & ~tower, 3] = 0
    for reg in (roof, tower, (yy > 176) & ~tower & ~roof & (np.asarray(im)[..., 3] > 200)):
        h = hole & reg; k = reg & ~hole & (a[..., 3] > 200); c = b[..., :3].copy(); w = k.astype(np.float32); c[~k] = 0
        for _ in range(140):
            sh = lambda v: sum(np.roll(v, q, x) for x in (0, 1) for q in (1, -1))
            W = sh(w); C = sh(c * w[..., None]); n = h & (W > 0); c[n] = C[n] / W[n][..., None]; w = np.where(n, 1, w)
        lost = h & (w == 0)
        for _ in range(3): c[h] = (sum(np.roll(c, q, x) for x in (0, 1) for q in (1, -1)) / 4)[h] * .5 + c[h] * .5
        c[h] += (rng.normal(0, 3, h.sum()))[:, None]
        if reg is roof:                                  # rzędy dachówek w uzupełnionym miejscu
            row = ((yy - 46) % 19 < 2) & h; c[row] *= .72
        b[h, :3] = np.clip(c[h], 0, 255); b[h, 3] = 255; b[lost, 3] = 0
    Image.fromarray(b.astype(np.uint8)).save(A / 'g6b.webp', quality=90)

if __name__ == '__main__': main()
