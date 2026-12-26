"""生成/校正炸金花主屏幕图标（红桃描边 + 茎，透明底，与 icon.svg 同画面）。

用法：python3 tools/make-icons.py
母版为仓库根目录 icon-512-v2.png。脚本先按 alpha 包围盒把图形居中
（v7.2.6 前母版整体左偏约 25px/512，用户实测「图标好像没有居中」；
v7.4.2 全图标真换新文件名 -v2——iOS 按 URL 缓存主屏幕图标，同名换内容
删掉重加仍是旧左偏图，v7.4.1 的 ?v=741 版本参数也被 iOS 无视，用户实测），
再派生 icon-192-v2.png / icon-180-v2.png（apple-touch-icon，
不透明深绿底 #051a0f，iOS 透明底会填黑）/
icon-maskable-512-v2.png（图形缩至 76% 留安全边）并同步 index.html 内
64px favicon 的 base64。只依赖 Pillow，CI 不跑它。
"""
import base64
import io
import re

from PIL import Image


def centered(img):
    """按 alpha 包围盒中心平移图形到画布中心（光学居中以包围盒为准）。"""
    bbox = img.getchannel('A').getbbox()
    if not bbox:
        return img
    w, h = img.size
    dx = round((w - (bbox[0] + bbox[2])) / 2)
    dy = round((h - (bbox[1] + bbox[3])) / 2)
    if dx == 0 and dy == 0:
        return img
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.alpha_composite(img, (dx, dy))
    print(f'center shift dx={dx} dy={dy} (bbox {bbox})')
    return out


def report(name, img):
    bbox = img.getchannel('A').getbbox()
    w, h = img.size
    cx, cy = (bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2
    print(f'{name}: {w}x{h} bbox={bbox} center=({cx:.1f},{cy:.1f}) '
          f'canvas=({w/2:.1f},{h/2:.1f}) offset=({cx-w/2:+.1f},{cy-h/2:+.1f})')


if __name__ == '__main__':
    master = centered(Image.open('icon-512-v2.png').convert('RGBA'))
    master.save('icon-512-v2.png', optimize=True)
    report('icon-512-v2.png', master)
    img = master.resize((192, 192), Image.LANCZOS)
    img.save('icon-192-v2.png', optimize=True)
    report('icon-192-v2.png', img)
    # apple-touch 180：不透明深绿底（与 theme-color 同色）
    bg = Image.new('RGBA', (180, 180), (5, 26, 15, 255))
    bg.alpha_composite(master.resize((180, 180), Image.LANCZOS))
    bg.convert('RGB').save('icon-180-v2.png', optimize=True)
    print('icon-180-v2.png: 180x180 不透明底 #051a0f')
    # maskable：图形缩至 76% 居中，四周留安全边，系统裁切不切图形
    inner = master.resize((round(512 * 0.76),) * 2, Image.LANCZOS)
    maskable = Image.new('RGBA', (512, 512), (0, 0, 0, 0))
    maskable.alpha_composite(inner, ((512 - inner.width) // 2, (512 - inner.height) // 2))
    maskable.save('icon-maskable-512-v2.png', optimize=True)
    report('icon-maskable-512-v2.png', maskable)
    # favicon 64px 同步进 index.html
    fav = master.resize((64, 64), Image.LANCZOS)
    buf = io.BytesIO()
    fav.save(buf, format='PNG', optimize=True)
    b64 = base64.b64encode(buf.getvalue()).decode()
    html = open('index.html', encoding='utf-8').read()
    html2, n = re.subn(r'(rel="icon"[^>]*base64,)[A-Za-z0-9+/=]+', r'\g<1>' + b64, html)
    assert n == 1, f'favicon 替换数 {n} != 1'
    open('index.html', 'w', encoding='utf-8').write(html2)
    report('favicon-64', fav)
    print('favicon base64 synced into index.html')
