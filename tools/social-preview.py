"""Regenerate the approved local social preview using pinned Playwright."""
from pathlib import Path
from struct import unpack

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'tools/social-preview.svg'
TARGET = ROOT / 'public/assets/social-preview.png'

with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_page(viewport={'width': 1200, 'height': 630}, device_scale_factor=1)
    page.set_content('<html><body style="margin:0">' + SOURCE.read_text() + '</body></html>')
    page.evaluate('document.fonts.ready')
    text = page.locator('svg text')
    assert text.text_content() == 'pheo.dev'
    bounds = text.bounding_box()
    assert bounds and bounds['x'] >= 80 and bounds['x'] + bounds['width'] <= 1116, bounds
    assert bounds['y'] >= 84 and bounds['y'] + bounds['height'] <= 546, bounds
    data = page.locator('svg').screenshot(type='png', animations='disabled')
    browser.close()

assert data[:8] == b'\x89PNG\r\n\x1a\n'
assert unpack('>II', data[16:24]) == (1200, 630)
assert len(data) < 100_000, len(data)
TARGET.write_bytes(data)
print(f'Generated {TARGET.relative_to(ROOT)}: {len(data)} bytes, 1200x630')
