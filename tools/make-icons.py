"""生成炸金花的主屏幕图标（纯矢量风格，与 icon.svg 同一画面）。

用法：python3 tools/make-icons.py
产物：仓库根目录 icon-192.png / icon-512.png / icon-180.png（apple-touch-icon）
      + icon-maskable-512.png（安卓自适应图标，四周留安全边）

画面：深绿牌桌渐变圆角方 + 金边 + 一张微微左倾的白牌（红 A + 黑桃）。
只依赖 Pillow，CI 不跑它；图标已随仓库提交，改版时手动重跑。
"""
from PIL import Image, ImageDraw, ImageFont

GREEN_TOP = (20, 104, 76)
GREEN_BOTTOM = (7, 54, 38)
GOLD = (217, 164, 65)
CARD = (253, 252, 247)
RED = (176, 30, 36)
INK = (20, 33, 61)

SERIF_BOLD = '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf'
SERIF = '/usr/share/fonts/truetype/freefont/FreeSerif.ttf'


def rounded_gradient(size, radius, pad=0):
    """竖向渐变底 + 金色描边；pad=0 为圆角方（圆角外透明），pad>0 为满幅方形 + 内缩金边（maskable）"""
    w = size
    grad = Image.new('RGB', (1, w))
    for y in range(w):
        t = y / (w - 1)
        grad.putpixel((0, y), tuple(int(GREEN_TOP[i] + (GREEN_BOTTOM[i] - GREEN_TOP[i]) * t) for i in range(3)))
    grad = grad.resize((w, w))

    img = Image.new('RGBA', (w, w), (0, 0, 0, 0))
    if pad > 0:
        img.paste(grad, (0, 0))  # maskable：整幅铺满，系统怎么裁都不露透明
    else:
        mask = Image.new('L', (w, w), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, w - 1], radius=radius, fill=255)
        img.paste(grad, (0, 0), mask)

    d2 = ImageDraw.Draw(img)
    lw = max(2, round(w * 0.028))
    d2.rounded_rectangle([pad + lw / 2, pad + lw / 2, w - 1 - pad - lw / 2, w - 1 - pad - lw / 2],
                         radius=radius, outline=GOLD + (255,), width=lw)
    return img


def card_layer(w):
    """白牌（含红 A 与黑桃），返回比画布略大的 RGBA，供旋转后贴回"""
    cw, ch = round(w * 0.33), round(w * 0.47)
    card = Image.new('RGBA', (cw * 2, ch * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(card)
    ox, oy = cw // 2, ch // 2
    d.rounded_rectangle([ox, oy, ox + cw, oy + ch], radius=round(cw * 0.13), fill=CARD + (255,))

    # 左上角 A
    fa = ImageFont.truetype(SERIF_BOLD, round(cw * 0.42))
    d.text((ox + cw * 0.10, oy + ch * 0.02), 'A', font=fa, fill=RED + (255,))

    # 中间黑桃
    fs = ImageFont.truetype(SERIF, round(cw * 0.62))
    sp = '\u2660'
    bbox = d.textbbox((0, 0), sp, font=fs)
    sw, sh = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text((ox + (cw - sw) / 2 - bbox[0], ogy := oy + ch * 0.56 - sh / 2 - bbox[1]), sp, font=fs, fill=INK + (255,))
    return card


def make(size, pad_ratio=0.0):
    img = rounded_gradient(size, radius=round(size * 0.22), pad=round(size * pad_ratio))
    card = card_layer(size).rotate(10, resample=Image.BICUBIC, expand=False)
    # card_layer 画布是 2 倍宽高，中心对齐
    img.alpha_composite(card, (size // 2 - card.width // 2, size // 2 - card.height // 2 - round(size * 0.01)))
    return img


if __name__ == '__main__':
    for name, size, pad in [('icon-192.png', 192, 0.0), ('icon-512.png', 512, 0.0),
                            ('icon-180.png', 180, 0.0), ('icon-maskable-512.png', 512, 0.10)]:
        make(size, pad).save(name, optimize=True)
        print('wrote', name)
