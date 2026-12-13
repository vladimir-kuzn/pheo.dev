"""Responsive and print design checks for the actual static artifact."""
import json
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
ROUTES = ('', 'notes/', 'notes/laravel-queues/')
WIDTHS = (320, 360, 390, 540, 640, 768, 1024, 1280, 1440, 1920, 2560)


def no_overflow(page):
    return page.evaluate("""() => ({
        width: innerWidth, document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth
    })""")


def keyboard_focus(page):
    # Track actual sequential keyboard navigation, rather than calling focus().
    targets = page.locator('a[href], button:not([disabled])').evaluate_all("""nodes =>
        nodes.filter(el => el.getClientRects().length && el.tabIndex >= 0)
            .map((el, index) => {
                el.dataset.focusProbe = String(index);
                return String(index);
            })""")
    assert targets, 'No keyboard targets'
    seen = set()
    for _ in range(len(targets) + 20):
        page.keyboard.press('Tab')
        focused = page.evaluate("""() => {
            const el = document.activeElement;
            if (!el || !el.hasAttribute('data-focus-probe')) return null;
            const style = getComputedStyle(el);
            return {id: el.dataset.focusProbe, visible: el.matches(':focus-visible'),
                outline: style.outlineStyle, width: parseFloat(style.outlineWidth)};
        }""")
        if focused is None:
            continue
        assert focused['visible'] and focused['outline'] not in ('none', 'hidden') and focused['width'] >= 2, focused
        seen.add(focused['id'])
        if seen == set(targets):
            break
    assert seen == set(targets), ('Missing keyboard targets', sorted(set(targets) - seen))
    return len(seen)


def main():
    dist = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'dist'
    output = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / 'test-artifacts/design'
    output.mkdir(parents=True, exist_ok=True)
    results, issues, focus_results = [], [], []
    with ThreadingHTTPServer(
        ('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(dist))
    ) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        base = f'http://127.0.0.1:{server.server_port}/'
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch()
                for locale in ('en', 'ru'):
                    for theme in ('light', 'dark'):
                        context = browser.new_context(color_scheme=theme, locale=locale,
                                                      device_scale_factor=1)
                        page = context.new_page()
                        page.on('pageerror', lambda error: issues.append(str(error)))
                        for route in ROUTES:
                            assert page.goto(base + locale + '/' + route).ok
                            for width in WIDTHS:
                                page.set_viewport_size({'width': width, 'height': 900})
                                info = no_overflow(page)
                                record = {'locale': locale, 'theme': theme, 'route': route, **info}
                                results.append(record)
                                if max(info['document'], info['body']) > width:
                                    issues.append({'overflow': record})
                                if width in (320, 2560):
                                    name = route.strip('/').replace('/', '-') or 'home'
                                    page.screenshot(path=output / f'{locale}-{theme}-{name}-{width}.png',
                                                    full_page=True, animations='disabled')
                            # 1280px at 200%/400% zoom corresponds to 640/320 CSS px.
                            # This checks the equivalent layout viewport, not browser chrome zoom.
                            page.set_viewport_size({'width': 320, 'height': 256})
                            if no_overflow(page)['document'] > 320:
                                issues.append({'reflow': [locale, theme, route]})
                            page.set_viewport_size({'width': 640, 'height': 900})
                            page.evaluate("""() => {
                                const nodes = Array.from(document.querySelectorAll(
                                    'header, header *, main, main *, footer, footer *'
                                )).filter(el => el instanceof HTMLElement);
                                const sizes = nodes.map(el => parseFloat(getComputedStyle(el).fontSize));
                                nodes.forEach((el, index) => el.style.fontSize = sizes[index] * 2 + 'px');
                            }""")
                            info = no_overflow(page)
                            results.append({'textResize': 200, 'locale': locale, 'theme': theme,
                                            'route': route, **info})
                            if max(info['document'], info['body']) > 640:
                                issues.append({'textResizeOverflow': [locale, theme, route, info]})
                            page.reload()
                            page.set_viewport_size({'width': 844, 'height': 390})
                            if no_overflow(page)['document'] > 844:
                                issues.append({'landscape': [locale, theme, route]})
                            page.emulate_media(reduced_motion='reduce')
                            expect(page.locator('html')).to_have_css('scroll-behavior', 'auto')
                            page.emulate_media(reduced_motion='no-preference')
                            for forced in ('none', 'active'):
                                page.emulate_media(forced_colors=forced)
                                page.reload()
                                focused = keyboard_focus(page)
                                focus_results.append({'locale': locale, 'theme': theme,
                                                      'route': route, 'forcedColors': forced,
                                                      'targets': focused})
                            page.emulate_media(forced_colors='none')
                        # Verify print tokens and code colors from all screen modes.
                        for route in ('', 'notes/laravel-queues/'):
                            page.goto(base + locale + '/' + route)
                            for mode in ('auto', 'light', 'dark'):
                                page.evaluate("""mode => {
                                    if (mode === 'auto') delete document.documentElement.dataset.theme;
                                    else document.documentElement.dataset.theme = mode;
                                }""", mode)
                                page.emulate_media(media='print')
                                expect(page.locator('body')).to_have_css('background-color', 'rgb(255, 255, 255)')
                                expect(page.locator('body')).to_have_css('color', 'rgb(0, 0, 0)')
                                expect(page.locator('.site-header')).to_be_hidden()
                                expect(page.locator('.site-footer')).to_be_hidden()
                                expect(page.locator('main h1')).to_be_visible()
                                assert page.locator('html').evaluate(
                                    "(el) => getComputedStyle(el).getPropertyValue('--ink').trim()"
                                ) == '#000'
                                if route:
                                    assert page.locator('.prose .astro-code').count() > 0
                                    assert page.locator('.prose .astro-code').evaluate_all("""nodes =>
                                        nodes.every(el => {
                                            const style = getComputedStyle(el);
                                            const sample = document.createElement('span');
                                            sample.style.color = style.getPropertyValue('--shiki-light');
                                            sample.style.backgroundColor = style.getPropertyValue('--shiki-light-bg');
                                            el.append(sample);
                                            const expected = getComputedStyle(sample);
                                            const equal = style.color === expected.color &&
                                                style.backgroundColor === expected.backgroundColor;
                                            sample.remove();
                                            return equal;
                                        })""")
                                name = 'article' if route else 'home'
                                page.pdf(path=output / f'print-{locale}-{theme}-{mode}-{name}.pdf',
                                         format='A4', print_background=True)
                                page.emulate_media(media='screen')
                        context.close()

                # Long content is a temporary DOM fixture, not a published article.
                page = browser.new_page(viewport={'width': 320, 'height': 844}, is_mobile=True,
                                        has_touch=True, color_scheme='light')
                page.goto(base + 'ru/notes/laravel-queues/')
                page.evaluate("""() => {
                    const prose = document.querySelector('.prose');
                    const p = document.createElement('p');
                    p.textContent = 'Сверхдлинноеслово'.repeat(30);
                    const pre = document.createElement('pre');
                    pre.id = 'fixture-code';
                    pre.textContent = 'x'.repeat(300);
                    const table = document.createElement('table');
                    table.id = 'fixture-table';
                    const row = table.insertRow();
                    for (let i = 0; i < 12; i++) {
                        const cell = row.insertCell();
                        cell.textContent = 'Длинная колонка';
                        cell.style.whiteSpace = 'nowrap';
                    }
                    // Match the native table and scroll container emitted by noteScrollRegions.
                    const wrapper = document.createElement('div');
                    wrapper.className = 'table-scroll';
                    wrapper.append(table);
                    prose.append(p, pre, wrapper);
                }""")
                expect(page.locator('#fixture-table')).to_have_css('display', 'table')
                for selector in ('#fixture-code', '.table-scroll:has(#fixture-table)'):
                    assert page.locator(selector).evaluate("""el => {
                        el.scrollLeft = 20;
                        return el.scrollWidth > el.clientWidth &&
                            getComputedStyle(el).overflowX === 'auto' && el.scrollLeft > 0;
                    }"""), selector
                assert no_overflow(page)['document'] <= 320
                page.goto(base + 'ru/')
                for selector in ('#theme-preference', '#language-preference a'):
                    for el in page.locator(selector).all():
                        box = el.bounding_box()
                        assert box and box['width'] >= 24 and box['height'] >= 24, (selector, box)
                # Capture target sizes for subsequent WCAG spacing/exception review.
                targets = page.locator('a, button').evaluate_all("""nodes => nodes
                    .filter(el => el.getClientRects().length)
                    .map(el => ({text: el.textContent.trim(), width: el.getBoundingClientRect().width,
                        height: el.getBoundingClientRect().height}))""")
                (output / 'touch-targets.json').write_text(json.dumps(targets, ensure_ascii=False, indent=2))
                page.close()
                browser.close()
        finally:
            server.shutdown()
            thread.join()
    (output / 'focus.json').write_text(json.dumps(focus_results, indent=2))
    assert len(focus_results) == 24
    print(f'PASS: {sum(row["targets"] for row in focus_results)} sequential keyboard focus observations across 24 conditions')
    (output / 'responsive.json').write_text(json.dumps({'results': results, 'issues': issues}, indent=2))
    assert not issues, issues
    print(f'PASS: {len(results)} responsive/text resize states, local code/table scroll, touch controls and print')


if __name__ == '__main__':
    main()
