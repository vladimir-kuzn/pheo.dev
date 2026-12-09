"""Single route: automatic/manual language and theme, persistence, responsive layout."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import re

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / 'test-artifacts'
ARTIFACTS.mkdir(exist_ok=True)
COLORS = {'light': 'rgb(247, 246, 242)', 'dark': 'rgb(24, 25, 23)'}


def check(page, lang, theme):
    expect(page.locator('html')).to_have_attribute('lang', lang)
    expect(page.locator('h1')).to_have_text('Владимир Кузнецов.' if lang == 'ru' else 'Vladimir Kuznetsov.')
    expect(page.locator('#work h2')).to_have_text('Избранные проекты' if lang == 'ru' else 'Selected projects')
    expect(page.locator('.project')).to_have_count(2)
    expect(page.locator('.skill')).to_have_count(4)
    expect(page.locator('body')).to_have_css('background-color', COLORS[theme])
    expect(page.locator('#language-preference')).to_have_attribute('aria-label', 'Язык' if lang == 'ru' else 'Language')
    expect(page.locator('#theme-preference')).to_have_attribute('aria-label', 'Тема' if lang == 'ru' else 'Theme')
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.evaluate("location.pathname === '/'"), page.url


def main():
    handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT / 'dist'))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        base = f'http://127.0.0.1:{server.server_port}/'
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch()
                try:
                    for device, viewport in [('desktop', {'width': 1440, 'height': 900}), ('mobile', {'width': 390, 'height': 844})]:
                        for lang in ['en', 'ru']:
                            page = browser.new_page(viewport=viewport, locale='ru-RU' if lang == 'ru' else 'en-US',
                                                    color_scheme='light', is_mobile=device == 'mobile',
                                                    has_touch=device == 'mobile', device_scale_factor=1)
                            errors = []
                            page.on('pageerror', lambda error: errors.append(str(error)))
                            page.on('requestfailed', lambda request: errors.append(request.url))
                            page.on('response', lambda response: errors.append(response.url) if response.status >= 400 else None)
                            assert page.goto(base).ok
                            check(page, lang, 'light')
                            language = page.locator('#language-preference')
                            theme = page.locator('#theme-preference')
                            expect(language).to_have_value('auto')
                            expect(theme).to_have_value('auto')
                            page.screenshot(path=ARTIFACTS / f'{device}-{lang}-light.png', full_page=True)
                            page.emulate_media(color_scheme='dark')
                            check(page, lang, 'dark')
                            page.screenshot(path=ARTIFACTS / f'{device}-{lang}-dark.png', full_page=True)
                            other = 'ru' if lang == 'en' else 'en'
                            language.select_option(other)
                            theme.select_option('light')
                            check(page, other, 'light')
                            page.reload()
                            check(page, other, 'light')
                            expect(language).to_have_value(other)
                            expect(theme).to_have_value('light')
                            theme.select_option('dark')
                            page.emulate_media(color_scheme='light')
                            check(page, other, 'dark')
                            page.reload()
                            check(page, other, 'dark')
                            expect(theme).to_have_value('dark')
                            language.select_option('auto')
                            theme.select_option('auto')
                            check(page, lang, 'light')
                            page.reload()
                            check(page, lang, 'light')
                            page.emulate_media(color_scheme='dark')
                            check(page, lang, 'dark')
                            page.locator('nav a[href="#work"]').click()
                            expect(page).to_have_url(re.compile(r'#work$'))
                            assert not errors, errors
                            page.close()
                    fallback = browser.new_page(locale='fr-FR', color_scheme='dark')
                    fallback.goto(base)
                    check(fallback, 'en', 'dark')
                    fallback.close()
                    no_js = browser.new_page(java_script_enabled=False, color_scheme='dark')
                    no_js.goto(base)
                    expect(no_js.locator('html')).to_have_attribute('lang', 'en')
                    expect(no_js.locator('h1')).to_be_visible()
                    expect(no_js.locator('body')).to_have_css('background-color', COLORS['dark'])
                    expect(no_js.locator('.preferences')).to_be_hidden()
                    assert no_js.request.get(base + 'ru/').status == 404
                    no_js.close()
                finally:
                    browser.close()
        finally:
            server.shutdown()
            thread.join()
    print('OK: one route, desktop/mobile, EN/RU, automatic/manual themes, persistence, fallback, navigation and layout')


if __name__ == '__main__':
    main()
