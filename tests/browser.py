"""Localized routes with preserved theme, navigation, notes and layout checks."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import quote, unquote
import re

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / 'test-artifacts'
ARTIFACTS.mkdir(exist_ok=True)
COLORS = {'light': 'rgb(250, 250, 250)', 'dark': 'rgb(20, 20, 20)'}
TEXT_COLORS = {'light': 'rgb(23, 23, 23)', 'dark': 'rgb(237, 237, 237)'}
THEME_COLORS = {'light': '#fafafa', 'dark': '#141414'}
LEGACY_RU = ['ru-основные-компоненты', 'ru-1-задачи-jobs', 'ru-2-очереди-queues', 'ru-3-воркеры-workers', 'ru-4-супервизор-supervisor']
LEGACY_EN = ['en-core-components', 'en-1-jobs', 'en-2-queues', 'en-3-workers', 'en-4-supervisor']


def route(base, lang, path=''):
    return base + lang + '/' + path


def check_theme(page, lang, theme, override=None):
    expect(page.locator('html')).to_have_attribute('lang', lang)
    expect(page.locator('body')).to_have_css('background-color', COLORS[theme])
    expect(page.locator('body')).to_have_css('color', TEXT_COLORS[theme])
    expect(page.locator('meta[name="theme-color"]')).to_have_attribute('content', THEME_COLORS[theme])
    button = page.locator('#theme-preference')
    expect(button).to_have_attribute('aria-label', re.compile(r'^Тема:' if lang == 'ru' else r'^Theme:'))
    expect(button).to_have_attribute('title', re.compile(r'^Тема:' if lang == 'ru' else r'^Theme:'))
    expect(button).to_have_attribute('data-mode', theme)
    expect(button.locator('svg')).to_have_count(2)
    for mode in ('light', 'dark'):
        icon = button.locator(f'[data-theme-icon="{mode}"]')
        if mode == theme:
            expect(icon).to_be_visible()
        else:
            expect(icon).to_be_hidden()
    assert page.evaluate("localStorage.getItem('pheo.theme')") == override
    assert ('(Auto)' in button.get_attribute('title') or '(Авто)' in button.get_attribute('title')) == (override is None)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def check_language(page, lang):
    group = page.locator('#language-preference')
    expect(group).to_have_attribute('aria-label', 'Язык' if lang == 'ru' else 'Language')
    expect(group.locator('a')).to_have_count(2)
    expect(group.locator('a[aria-current="page"]')).to_have_count(1)
    expect(group.locator(f'a[hreflang="{lang}"]')).to_have_attribute('aria-current', 'page')
    expect(page.locator('.preferences select')).to_have_count(0)


def check_home(page, base, lang, theme, override=None):
    expect(page).to_have_url(route(base, lang))
    expect(page.locator('h1')).to_have_text('Владимир Кузнецов.' if lang == 'ru' else 'Vladimir Kuznetsov.')
    expect(page.locator('#work h2')).to_have_text('Избранные проекты' if lang == 'ru' else 'Selected projects')
    expect(page.locator('.project')).to_have_count(2)
    expect(page.locator('.skill')).to_have_count(4)
    check_theme(page, lang, theme, override)
    check_language(page, lang)


def switch(page, lang, keyboard=False):
    link = page.locator(f'#language-preference a[hreflang="{lang}"]')
    if keyboard:
        link.press('Enter')
    else:
        link.click()


def check_theme_runtime(browser, base):
    # A saved override must apply by the first observable animation frame,
    # before the page's normal ready-state assertions.
    for system, override in [('light', 'dark'), ('dark', 'light')]:
        context = browser.new_context(color_scheme=system)
        try:
            page = context.new_page()
            page.add_init_script(f"""(() => {{
                localStorage.setItem('pheo.theme', '{override}');
                window.__firstThemeFrame = new Promise(resolve => requestAnimationFrame(() => {{
                    resolve({{
                        override: document.documentElement.dataset.theme,
                        meta: document.querySelector('meta[name="theme-color"]')?.content
                    }});
                }}));
            }})()""")
            assert page.goto(route(base, 'en')).ok
            assert page.evaluate("window.__firstThemeFrame") == {
                'override': override, 'meta': THEME_COLORS[override],
            }
            check_theme(page, 'en', override, override)
        finally:
            context.close()

    # Genuine same-origin storage events across separate documents.
    context = browser.new_context(color_scheme='light')
    try:
        first, second = context.new_page(), context.new_page()
        errors = []
        for page in (first, second):
            page.on('pageerror', lambda error: errors.append(str(error)))
        first.goto(route(base, 'en'))
        second.goto(route(base, 'ru'))
        check_theme(first, 'en', 'light')
        check_theme(second, 'ru', 'light')
        first.locator('#theme-preference').click()
        check_theme(first, 'en', 'dark', 'dark')
        check_theme(second, 'ru', 'dark', 'dark')
        first.emulate_media(color_scheme='dark')
        check_theme(first, 'en', 'dark', 'dark')
        first.locator('#theme-preference').click()
        check_theme(first, 'en', 'light', 'light')
        check_theme(second, 'ru', 'light', 'light')
        first.locator('#theme-preference').click()
        check_theme(first, 'en', 'dark')
        check_theme(second, 'ru', 'light')
        first.evaluate("localStorage.setItem('pheo.theme', 'invalid')")
        expect(second.locator('#theme-preference')).to_have_attribute('data-mode', 'light')
        assert '(Авто)' in second.locator('#theme-preference').get_attribute('title')
        first.reload()
        expect(first.locator('body')).to_have_css('background-color', COLORS['dark'])
        assert '(Auto)' in first.locator('#theme-preference').get_attribute('title')
        first.evaluate("localStorage.clear()")
        check_theme(second, 'ru', 'light')
        assert not errors, errors
    finally:
        context.close()

    blocked = browser.new_page(color_scheme='dark')
    errors = []
    blocked.on('pageerror', lambda error: errors.append(str(error)))
    blocked.add_init_script("Object.defineProperty(window, 'localStorage', {get() {throw new Error('blocked');}})")
    blocked.goto(route(base, 'en'))
    expect(blocked.locator('body')).to_have_css('background-color', COLORS['dark'])
    blocked.locator('#theme-preference').click()
    expect(blocked.locator('body')).to_have_css('background-color', COLORS['light'])
    blocked.locator('#theme-preference').click()
    expect(blocked.locator('body')).to_have_css('background-color', COLORS['dark'])
    assert not errors, errors
    blocked.close()
    print('PASS: initial theme frame, cross-tab storage, invalid storage and blocked storage')


def check_social_preview(browser, base):
    # Metadata is fetched only by crawlers; normal browsing must not fetch the PNG.
    for js in (True, False):
        page = browser.new_page(java_script_enabled=js)
        requests = []
        page.on('request', lambda request: requests.append(request.url))
        for path in ('', 'en/', 'ru/', 'en/notes/', 'ru/notes/',
                     'en/notes/laravel-queues/', 'ru/notes/laravel-queues/'):
            page.goto(base + path)
            page.wait_for_load_state('networkidle')
            expect(page.locator('meta[property="og:image"]')).to_have_attribute(
                'content', 'https://pheo.dev/assets/social-preview.png')
        assert not any('/assets/social-preview.png' in url for url in requests), requests
        page.close()
    page = browser.new_page()
    response = page.goto(base + 'assets/social-preview.png')
    assert response and response.ok and response.headers['content-type'] == 'image/png'
    assert page.locator('img').evaluate('(img) => [img.naturalWidth, img.naturalHeight]') == [1200, 630]
    page.close()
    print('PASS: social preview local PNG decodes; no automatic image request with or without JS')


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
                            other = 'ru' if lang == 'en' else 'en'
                            page = browser.new_page(viewport=viewport, locale='ru-RU' if other == 'ru' else 'en-US',
                                                    color_scheme='light', is_mobile=device == 'mobile',
                                                    has_touch=device == 'mobile', device_scale_factor=1)
                            errors = []
                            page.on('pageerror', lambda error: errors.append(str(error)))
                            page.on('requestfailed', lambda request: errors.append(request.url))
                            page.on('response', lambda response: errors.append(response.url) if response.status >= 400 else None)
                            assert page.goto(route(base, lang)).ok
                            check_home(page, base, lang, 'light')
                            page.evaluate("(locale) => localStorage.setItem('pheo.language', locale)", other)
                            page.reload()
                            check_home(page, base, lang, 'light')
                            page.screenshot(path=ARTIFACTS / f'{device}-{lang}-light.png', full_page=True)
                            page.emulate_media(color_scheme='dark')
                            check_home(page, base, lang, 'dark')
                            page.screenshot(path=ARTIFACTS / f'{device}-{lang}-dark.png', full_page=True)
                            switch(page, other)
                            page.locator('#theme-preference').click()
                            check_home(page, base, other, 'light', 'light')
                            page.reload()
                            check_home(page, base, other, 'light', 'light')
                            page.emulate_media(color_scheme='light')
                            check_theme(page, other, 'light', 'light')
                            page.locator('#theme-preference').press('Enter')
                            check_home(page, base, other, 'dark', 'dark')
                            page.reload()
                            check_home(page, base, other, 'dark', 'dark')
                            switch(page, lang, keyboard=True)
                            page.locator('#theme-preference').click()
                            check_home(page, base, lang, 'light')
                            page.reload()
                            check_home(page, base, lang, 'light')
                            page.emulate_media(color_scheme='dark')
                            check_home(page, base, lang, 'dark')
                            page.locator('#theme-preference').click()
                            check_theme(page, lang, 'light', 'light')
                            page.locator('#theme-preference').click()
                            check_theme(page, lang, 'dark')
                            page.evaluate("""(locale) => {
                                Object.defineProperty(navigator, 'languages', { configurable: true, get: () => [locale] });
                                window.dispatchEvent(new Event('languagechange'));
                            }""", other)
                            check_home(page, base, lang, 'dark')
                            assert page.evaluate("localStorage.getItem('pheo.language')") == lang
                            switch(page, other)
                            check_home(page, base, other, 'dark')
                            page.go_back()
                            check_home(page, base, lang, 'dark')
                            page.go_forward()
                            check_home(page, base, other, 'dark')
                            page.locator('nav a[href="#work"]').click()
                            expect(page).to_have_url(re.compile(r'#work$'))
                            assert not errors, errors
                            page.goto(route(base, lang))
                            page.locator('.section-heading a').click()
                            expect(page).to_have_url(route(base, lang, 'notes/'))
                            expect(page.locator('.note-row').first).to_be_visible()
                            page.locator(f'a.note-row[href="/{lang}/notes/laravel-queues/"]').click()
                            expect(page).to_have_url(route(base, lang, 'notes/laravel-queues/'))
                            expect(page.locator('.note-title span')).to_have_text(re.compile(r'Laravel'))
                            expect(page.locator('.note-variant pre')).to_have_count(4)
                            expect(page.locator('.note-toc li')).to_have_count(5)
                            for locale in ('ru', 'en'):
                                switch(page, locale)
                                expect(page).to_have_url(route(base, locale, 'notes/laravel-queues/'))
                                expect(page.locator('.note-variant')).to_have_count(1)
                                expect(page.locator('.note-variant')).to_have_attribute('lang', locale)
                                expect(page.locator('.note-meta time').first).to_have_attribute('datetime', '2024-07-29')
                                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                                for color in ('light', 'dark'):
                                    if page.locator('#theme-preference').get_attribute('data-mode') != color:
                                        page.locator('#theme-preference').click()
                                    check_theme(page, locale, color, None if color == 'dark' else 'light')
                                    page.screenshot(path=ARTIFACTS / f'note-{device}-{locale}-{color}.png', full_page=True)
                            page.locator('.note-toc a').first.click()
                            expect(page).to_have_url(re.compile(r'/notes/laravel-queues/#.+'))
                            page.locator('.back-link').click()
                            expect(page).to_have_url(route(base, 'en', 'notes/'))
                            page.locator('.brand').click()
                            expect(page).to_have_url(route(base, 'en'))
                            assert not errors, errors
                            page.close()
                    # Root negotiates; explicitly localized documents never do.
                    for languages, saved, expected in [
                        (['ru-RU'], None, 'ru'),
                        (['en-US'], None, 'en'),
                        (['fr-FR', 'ru-RU'], None, 'ru'),
                        (['de-DE'], None, 'en'),
                        (['ru-RU'], 'en', 'en'),
                        (['en-US'], 'ru', 'ru'),
                        (['ru-RU'], 'corrupt', 'ru'),
                    ]:
                        root = browser.new_page(color_scheme='light')
                        root.add_init_script(f"""Object.defineProperty(navigator, 'languages', {{get: () => {languages!r}}});""")
                        if saved is not None:
                            root.goto(route(base, 'en'))
                            root.evaluate("(value) => localStorage.setItem('pheo.language', value)", saved)
                        root.goto(base + '?from=test#about')
                        expect(root).to_have_url(route(base, expected) + '?from=test#about')
                        expect(root.locator('html')).to_have_attribute('lang', expected)
                        other = 'en' if expected == 'ru' else 'ru'
                        root.goto(route(base, other))
                        expect(root).to_have_url(route(base, other))
                        switch(root, other)
                        expect(root).to_have_url(route(base, other))
                        expect(root.locator('html')).to_have_attribute('lang', other)
                        assert root.evaluate("localStorage.getItem('pheo.language')") == other
                        root.goto(base)
                        expect(root).to_have_url(route(base, other))
                        root.close()
                    blocked = browser.new_page(locale='ru-RU')
                    blocked.add_init_script("Object.defineProperty(window, 'localStorage', {get() {throw new Error('blocked');}})")
                    blocked.goto(base)
                    expect(blocked).to_have_url(route(base, 'ru'))
                    switch(blocked, 'en')
                    expect(blocked).to_have_url(route(base, 'en'))
                    blocked.close()
                    fallback = browser.new_page(locale='fr-FR', color_scheme='dark')
                    fallback.goto(base)
                    check_home(fallback, base, 'en', 'dark')
                    for anchor in LEGACY_EN:
                        fallback.goto(base + 'notes/laravel-queues/#' + quote(anchor))
                        expect(fallback).to_have_url(route(base, 'en', 'notes/laravel-queues/#' + quote(anchor)))
                        expect(fallback.locator('[id="' + anchor + '"]')).to_be_visible()
                    for anchor in LEGACY_RU:
                        fallback.goto(base + 'notes/laravel-queues/#' + quote(anchor))
                        expect(fallback).to_have_url(route(base, 'ru', 'notes/laravel-queues/#' + quote(anchor)))
                        expect(fallback.locator('[id="' + anchor + '"]')).to_be_visible()
                    fallback.goto(base + 'notes/laravel-queues/#ru-not-a-known-fragment')
                    expect(fallback).to_have_url(route(base, 'en', 'notes/laravel-queues/#ru-not-a-known-fragment'))
                    fallback.goto(base + 'notes/?from=old')
                    expect(fallback).to_have_url(route(base, 'en', 'notes/?from=old'))
                    fallback.close()
                    no_js = browser.new_page(java_script_enabled=False, color_scheme='dark')
                    no_js.goto(base)
                    expect(no_js).to_have_url(route(base, 'en'))
                    no_js.goto(base + 'notes/')
                    expect(no_js).to_have_url(route(base, 'en', 'notes/'))
                    no_js.goto(base + 'notes/laravel-queues/')
                    expect(no_js).to_have_url(route(base, 'en', 'notes/laravel-queues/'))
                    for lang in ('en', 'ru'):
                        for path in ('', 'notes/', 'notes/laravel-queues/'):
                            assert no_js.goto(route(base, lang, path)).ok
                            expect(no_js.locator('html')).to_have_attribute('lang', lang)
                            expect(no_js.locator('h1')).to_be_visible()
                            expect(no_js.locator('body')).to_have_css('background-color', COLORS['dark'])
                            expect(no_js.locator('#theme-preference')).to_be_hidden()
                            expect(no_js.locator('#language-preference')).to_be_visible()
                            other = 'en' if lang == 'ru' else 'ru'
                            switch(no_js, other)
                            expect(no_js).to_have_url(route(base, other, path))
                            if path == 'notes/laravel-queues/':
                                expect(no_js.locator('.note-variant')).to_have_attribute('lang', other)
                                expect(no_js.locator('.note-variant pre')).to_have_count(4)
                    no_js.close()
                    check_theme_runtime(browser, base)
                    check_social_preview(browser, base)
                finally:
                    browser.close()
        finally:
            server.shutdown()
            thread.join()
    print('OK: localized EN/RU URL priority, history, themes, persistence, no-JS, legacy anchors and layout')


if __name__ == '__main__':
    main()
