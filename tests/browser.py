"""Test both languages at desktop and mobile viewport sizes."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import re

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / 'test-artifacts'
ARTIFACTS.mkdir(exist_ok=True)


def main():
    handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT / 'public'))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        base = f'http://127.0.0.1:{server.server_port}/'
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch()
                try:
                    for device, viewport in [
                        ('desktop', {'width': 1440, 'height': 900}),
                        ('mobile', {'width': 390, 'height': 844}),
                    ]:
                        page = browser.new_page(viewport=viewport, device_scale_factor=1,
                                                is_mobile=device == 'mobile',
                                                has_touch=device == 'mobile')
                        errors = []
                        page.on('pageerror', lambda error: errors.append(str(error)))
                        page.on('requestfailed', lambda request: errors.append(request.url))
                        page.on('response', lambda response: errors.append(response.url)
                                if response.status >= 400 else None)
                        for lang, path in [('en', ''), ('ru', 'ru/')]:
                            response = page.goto(base + path)
                            assert response and response.ok
                            expect(page.locator('html')).to_have_attribute('lang', lang)
                            expect(page.locator('h1')).to_be_visible()
                            expect(page.locator('.project')).to_have_count(2)
                            expect(page.locator('.skill')).to_have_count(4)
                            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), device
                            assert page.evaluate("getComputedStyle(document.body).backgroundColor") == 'rgb(247, 246, 242)'
                            page.screenshot(path=ARTIFACTS / f'{device}-{lang}.png', full_page=True)
                            other = 'ru' if lang == 'en' else 'en'
                            page.locator(f'.languages a[lang={other}]').click()
                            expect(page.locator('html')).to_have_attribute('lang', other)
                            page.locator('nav a[href="#work"]').click()
                            expect(page).to_have_url(re.compile(r'#work$'))
                        assert not errors, errors
                        page.close()
                finally:
                    browser.close()
        finally:
            server.shutdown()
            thread.join()
    print('OK: desktop/mobile, EN/RU, language switch, navigation and layout')


if __name__ == '__main__':
    main()
