"""把老師用 Gemini 畫的原圖轉成遊戲用的 webp。原圖不動。用法：python3 tools/import_art.py <原始圖檔資料夾>"""
import sys, pathlib
from PIL import Image
S = pathlib.Path(sys.argv[1]); D = pathlib.Path(__file__).parent.parent / 'assets'
def save(im, n, q=82): im.convert('RGB').save(D / f'{n}.webp', quality=q, method=6); print(n, im.size)
for n, o in (('F1', 'wall'), ('F2', 'floor'), ('F3', 'wood'), ('F4', 'carpet')): save(Image.open(S / f'{n}.jpeg').resize((1024, 1024)), o)
for n, o in (('D1', 'end_out'), ('D2_v2', 'end_in')): save(Image.open(S / f'{n}.jpeg').resize((1024, 576), Image.LANCZOS), o)
# 牆上的掛畫：從 A1 取出畫面並拉正（座標以 1400 寬為準）
im = Image.open(S / 'A1.jpeg'); k = im.width / 1400
q = [(1168, 222), (1168, 336), (1286, 328), (1286, 192)]
save(im.transform((512, 400), Image.QUAD, [c * k for p in q for c in p], Image.BICUBIC), 'picture')
