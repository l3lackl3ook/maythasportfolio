"""Build the browser, share and install icons from the approved Afterglow SVG."""
from pathlib import Path
import os
import re
import struct

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets'
source = (ASSETS / 'afterglow.svg').read_text()
content = source[source.index('  <defs>'):source.index('</svg>')]


def icon(side, maskable=False):
    scale = .75 if maskable else .96
    radius = 0 if maskable or side == 180 else 28
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{side}" height="{side}" viewBox="0 0 140 140">
  <rect width="140" height="140" rx="{radius}" fill="#06131b"/>
  <g transform="translate(70 70) scale({scale}) translate(-70 -61)">
{content}  </g>
</svg>
'''


def ico(images):
    entries = bytearray(struct.pack('<HHH', 0, 1, len(images)))
    offset = 6 + 16 * len(images)
    for side, data in images.items():
        entries += struct.pack('<BBBBHHII', side, side, 0, 0, 1, 32, len(data), offset)
        offset += len(data)
    return entries + b''.join(images.values())


def render():
    (ASSETS / 'favicon.svg').write_text(icon(48))
    paths = re.findall(r'<path id="(?:letter|star)" d="([^"]+)"', content)
    (ASSETS / 'pinned-tab.svg').write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">'
        + ''.join(f'<path transform="translate(0 14)" d="{d}"/>' for d in paths)
        + '</svg>\n')
    frames = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        page = browser.new_page(viewport=dict(width=512, height=512))
        for size in (16, 32, 48, 96, 180, 192, 512):
            page.set_content('<style>body{margin:0}</style>' + icon(size, size >= 192))
            name = 'apple-touch-icon' if size == 180 else f'icon-{size}' if size >= 192 else f'favicon-{size}'
            data = page.screenshot(clip=dict(x=0, y=0, width=size, height=size), omit_background=True)
            # A partially composited favicon can have the right dimensions but no letter.
            assert page.evaluate("""async bytes => {
                const img = await createImageBitmap(new Blob([new Uint8Array(bytes)], {type:'image/png'}));
                const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d');
                ctx.drawImage(img, 0, 0);
                const pixels = ctx.getImageData(0, 0, img.width, img.height).data;
                let lit = 0;
                for (let i=0; i<pixels.length; i+=4) if (pixels[i+1]>120 && pixels[i+3]>128) lit++;
                return lit > img.width * img.height * .08;
            }""", list(data)), name
            (ASSETS / (name + '.png')).write_bytes(data)
            if size <= 48:
                frames[size] = data
        browser.close()
    for target in (ROOT, ASSETS):
        (target / 'favicon.ico').write_bytes(ico(frames))
    (ROOT / 'Maythas-site-logo.png').write_bytes((ASSETS / 'icon-512.png').read_bytes())


if __name__ == '__main__':
    render()
