"""Regenerate the homepage preview and the shared background using pinned Playwright."""
from base64 import b64encode
from io import BytesIO
from pathlib import Path
from struct import unpack

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'tools/social-preview.svg'
GRAIN = ROOT / 'public/assets/grain.svg'
TARGET = ROOT / 'public/assets/social-preview.png'
BACKGROUND = ROOT / 'src/build/social-preview-background.png'


def save_preview(screenshot: bytes, target: Path) -> None:
    # The artwork is monochrome. Store one channel per pixel without quantizing the grain.
    with Image.open(BytesIO(screenshot)) as image, BytesIO() as png:
        image.convert('L').save(png, format='PNG', optimize=True)
        data = png.getvalue()

    assert data[:8] == b'\x89PNG\r\n\x1a\n'
    assert unpack('>II', data[16:24]) == (1200, 630)
    assert len(data) < 100_000, len(data)
    target.write_bytes(data)
    print(f'Generated {target.relative_to(ROOT)}: {len(data)} bytes, 1200x630')


# The inline SVG is rendered without a server, so embed the site's original tile.
grain_url = 'data:image/svg+xml;base64,' + b64encode(GRAIN.read_bytes()).decode('ascii')
svg = SOURCE.read_text().replace('../public/assets/grain.svg', grain_url)

with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_page(viewport={'width': 1200, 'height': 630}, device_scale_factor=1)
    page.set_content('<html><body style="margin:0">' + svg + '</body></html>')
    page.evaluate('document.fonts.ready')
    text = page.locator('svg text')
    assert text.text_content() == 'pheo.dev'
    bounds = text.bounding_box()
    assert bounds and bounds['x'] >= 80 and bounds['x'] + bounds['width'] <= 1116, bounds
    assert bounds['y'] >= 84 and bounds['y'] + bounds['height'] <= 546, bounds
    image = page.locator('svg')
    preview = image.screenshot(type='png', animations='disabled')
    text.evaluate('(wordmark) => wordmark.remove()')
    background = image.screenshot(type='png', animations='disabled')
    browser.close()

save_preview(preview, TARGET)
save_preview(background, BACKGROUND)
