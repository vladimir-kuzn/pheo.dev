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
    theme_button = page.locator('#theme-preference')
    expect(theme_button).to_have_attribute('aria-label', re.compile(r'^Тема:' if lang == 'ru' else r'^Theme:'))
    expect(theme_button).to_have_attribute('title', re.compile(r'^Тема:' if lang == 'ru' else r'^Theme:'))
    expect(page.locator('#language-preference button[aria-pressed="true"]')).to_have_count(1)
    expect(page.locator('.preferences select')).to_have_count(0)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.evaluate("location.pathname === '/'"), page.url


def check_modes(page, language, theme, language_override=None, theme_override=None):
    group = page.locator('#language-preference')
    expect(group.locator('button')).to_have_count(2)
    for mode in ('ru', 'en'):
        expect(group.locator(f'[data-language="{mode}"]')).to_have_attribute('aria-pressed', str(mode == language).lower())
    button = page.locator('#theme-preference')
    expect(button).to_have_attribute('data-mode', theme)
    expect(button.locator('svg')).to_have_count(2)
    for mode in ('light', 'dark'):
        icon = button.locator(f'[data-theme-icon="{mode}"]')
        if mode == theme:
            expect(icon).to_be_visible()
        else:
            expect(icon).to_be_hidden()
    assert page.evaluate("localStorage.getItem('pheo.language')") == language_override
    assert page.evaluate("localStorage.getItem('pheo.theme')") == theme_override
    assert ('(Auto)' in button.get_attribute('title') or '(Авто)' in button.get_attribute('title')) == (theme_override is None)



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
                            check_modes(page, lang, 'light')
                            page.screenshot(path=ARTIFACTS / f'{device}-{lang}-light.png', full_page=True)
                            page.emulate_media(color_scheme='dark')
                            check(page, lang, 'dark')
                            check_modes(page, lang, 'dark')
                            page.screenshot(path=ARTIFACTS / f'{device}-{lang}-dark.png', full_page=True)
                            other = 'ru' if lang == 'en' else 'en'
                            language.locator(f'[data-language="{other}"]').click()
                            theme.click()
                            check(page, other, 'light')
                            check_modes(page, other, 'light', other, 'light')
                            page.reload()
                            check(page, other, 'light')
                            check_modes(page, other, 'light', other, 'light')
                            # An override remains fixed when the OS changes.
                            page.emulate_media(color_scheme='light')
                            check_modes(page, other, 'light', other, 'light')
                            theme.press('Enter')
                            check(page, other, 'dark')
                            check_modes(page, other, 'dark', other, 'dark')
                            page.reload()
                            check(page, other, 'dark')
                            check_modes(page, other, 'dark', other, 'dark')
                            # Selecting the browser language and OS theme clears overrides.
                            language.locator(f'[data-language="{lang}"]').press('Space')
                            theme.click()
                            check(page, lang, 'light')
                            check_modes(page, lang, 'light')
                            page.reload()
                            check_modes(page, lang, 'light')
                            page.emulate_media(color_scheme='dark')
                            check(page, lang, 'dark')
                            check_modes(page, lang, 'dark')
                            # With dark as system default, two clicks return to auto dark.
                            theme.click()
                            check_modes(page, lang, 'light', None, 'light')
                            theme.click()
                            check_modes(page, lang, 'dark')
                            # Simulate a browser locale change and verify auto vs explicit override.
                            page.evaluate("""(locale) => {
                                Object.defineProperty(navigator, 'languages', { configurable: true, get: () => [locale] });
                                window.dispatchEvent(new Event('languagechange'));
                            }""", other)
                            check(page, other, 'dark')
                            check_modes(page, other, 'dark')
                            language.locator(f'[data-language="{lang}"]').click()
                            check_modes(page, lang, 'dark', lang)
                            language.locator(f'[data-language="{other}"]').click()
                            check_modes(page, other, 'dark')
                            page.locator('nav a[href="#work"]').click()
                            expect(page).to_have_url(re.compile(r'#work$'))
                            assert not errors, errors
                            # Notes use the same preferences and URL in both languages.
                            page.goto(base)
                            page.locator('.section-heading a').click()
                            expect(page).to_have_url(re.compile(r'/notes/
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
                    no_js.goto(base + 'notes/laravel-queues/')
                    expect(no_js.locator('.note-variant:visible')).to_have_attribute('lang', 'en')
                    expect(no_js.locator('.note-variant:visible pre')).to_have_count(4)
                    no_js.close()
                finally:
                    browser.close()
        finally:
            server.shutdown()
            thread.join()
    print('OK: one route, desktop/mobile, EN/RU, automatic/manual themes, persistence, fallback, navigation and layout')


if __name__ == '__main__':
    main()
))
                            expect(page.locator('.note-row').first).to_be_visible()
                            page.locator('a[href="./laravel-queues/"]').click()
                            expect(page).to_have_url(re.compile(r'/notes/laravel-queues/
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
))
                            expect(page.locator('.note-title span:visible')).to_have_text(re.compile(r'Laravel'))
                            expect(page.locator('.note-variant:visible pre')).to_have_count(4)
                            expect(page.locator('.note-toc:visible li')).to_have_count(5)
                            for locale in ('ru', 'en'):
                                page.locator(f'[data-language="{locale}"]').click()
                                expect(page.locator('html')).to_have_attribute('lang', locale)
                                expect(page.locator('.note-variant:visible')).to_have_attribute('lang', locale)
                                expect(page.locator('.note-meta:visible time').first).to_have_attribute('datetime', '2024-07-29')
                                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                                for color in ('light', 'dark'):
                                    if page.locator('#theme-preference').get_attribute('data-mode') != color:
                                        page.locator('#theme-preference').click()
                                    expect(page.locator('body')).to_have_css('background-color', COLORS[color])
                                    page.screenshot(path=ARTIFACTS / f'note-{device}-{locale}-{color}.png', full_page=True)
                            page.locator('.note-toc:visible a').first.click()
                            expect(page).to_have_url(re.compile(r'/notes/laravel-queues/#.+'))
                            page.locator('.back-link').click()
                            expect(page).to_have_url(re.compile(r'/notes/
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
))
                            page.locator('.brand').click()
                            expect(page).to_have_url(base)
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
