"""Compare actual inline and external build artifacts; local, uncompressed HTTP."""
import gzip
import json
import sys
from functools import partial
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROUTES = ('en/', 'en/notes/', 'en/notes/markdown-playground/')


class Styles(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.inline = []
        self.in_style = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'link' and attrs.get('rel') == 'stylesheet':
            self.links.append(attrs['href'])
        if tag == 'style':
            self.in_style = True

    def handle_endtag(self, tag):
        if tag == 'style':
            self.in_style = False

    def handle_data(self, data):
        if self.in_style:
            self.inline.append(data)


class CacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'public, max-age=3600' if self.path.endswith('.css') else 'no-cache')
        super().end_headers()


def metrics(root, *, external):
    pages, seen = [], set()
    for route in ROUTES:
        raw = (root / route / 'index.html').read_bytes()
        parser = Styles()
        parser.feed(raw.decode())
        assert bool(parser.links) == external, (route, parser.links)
        css = {href: (root / urlsplit(href).path.lstrip('/')).read_bytes() for href in parser.links}
        pages.append({
            'route': route, 'htmlBytes': len(raw), 'htmlGzip': len(gzip.compress(raw, mtime=0)),
            'inlineCssBytes': sum(len(s.encode()) for s in parser.inline),
            'cssBytes': sum(map(len, css.values())),
            'coldGzip': len(gzip.compress(raw, mtime=0)) + sum(len(gzip.compress(b, mtime=0)) for b in css.values()),
            'navigationGzip': len(gzip.compress(raw, mtime=0)) + sum(
                len(gzip.compress(b, mtime=0)) for href, b in css.items() if href not in seen),
            'cssLinks': list(css),
        })
        seen.update(css)
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(CacheHandler, directory=str(root))) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        base = f'http://127.0.0.1:{server.server_port}/'
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch()
                for _ in range(3):
                    context = browser.new_context()
                    page = context.new_page()
                    page.add_init_script("""window.violations = [];
                        addEventListener('securitypolicyviolation', event =>
                            window.violations.push(event.violatedDirective))""")
                    cached = set()
                    for route, data in zip(ROUTES, pages):
                        assert page.goto(base + route).ok
                        sample = page.evaluate("""() => ({
                            violations: window.violations,
                            shell: getComputedStyle(document.querySelector('.shell')).maxWidth,
                            navigation: performance.getEntriesByType('navigation')[0].transferSize,
                            css: performance.getEntriesByType('resource')
                                .filter(r => r.name.endsWith('.css'))
                                .map(r => ({url: r.name, transfer: r.transferSize})),
                            domContentLoaded: performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
                        })""")
                        assert not sample['violations'], (route, sample)
                        assert sample['shell'] != 'none', (route, sample)
                        assert page.evaluate("Array.from(document.styleSheets).every(sheet => sheet.cssRules.length)"), route
                        fetched = {urlsplit(item['url']).path: item['transfer'] for item in sample['css']}
                        assert set(fetched) == set(data['cssLinks']), (route, sample)
                        for href, transfer in fetched.items():
                            assert (transfer == 0) == (href in cached), (route, href, transfer)
                        cached.update(fetched)
                        data.setdefault('localHttpSamples', []).append(sample)
                    context.close()
                browser.close()
        finally:
            server.shutdown()
            thread.join()
    return {'pages': pages, 'firstColdGzip': pages[0]['coldGzip'],
            'threePageGzipWithCache': sum(p['navigationGzip'] for p in pages)}


if __name__ == '__main__':
    inline, external, output = map(Path, sys.argv[1:])
    result = {'inline': metrics(inline, external=False), 'external': metrics(external, external=True),
              'limitations': 'gzip estimates; local HTTP is uncompressed, CSS cache is synthetic max-age=3600; timings not production measurements'}
    output.write_text(json.dumps(result, indent=2))
    print(json.dumps(result, indent=2))
