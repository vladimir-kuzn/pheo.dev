from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parents[1] / 'dist'

class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.links = []
        self.headings = 0
        self.lang = None
        self.scripts = 0
        self.script_sources = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'script':
            self.scripts += 1
            if 'src' in attrs:
                self.script_sources.append(attrs['src'])
        if tag == 'html':
            self.lang = attrs.get('lang')
        if tag == 'h1':
            self.headings += 1
        if 'id' in attrs:
            assert attrs['id'] not in self.ids, f'Duplicate ID: {attrs["id"]}'
            self.ids.add(attrs['id'])
        for key in ('href', 'src'):
            if key in attrs:
                self.links.append(attrs[key])

docs = {}
for path in ROOT.rglob('*.html'):
    doc = Document()
    doc.feed(path.read_text(encoding='utf-8'))
    assert doc.headings == 1 and doc.lang in ('en', 'ru'), path
    assert doc.scripts == 1 and not doc.script_sources, 'Expected one inline preference script'
    docs[path.resolve()] = doc
assert {(ROOT / 'index.html').resolve(), (ROOT / 'notes/index.html').resolve(), (ROOT / 'notes/laravel-queues/index.html').resolve()} <= set(docs)
assert not (ROOT / 'ru').exists()
assert all(path == (ROOT / 'index.html').resolve() or path.is_relative_to(ROOT / 'notes') for path in docs)
assert {doc.lang for doc in docs.values()} == {'en'}
for path, doc in docs.items():
    for link in doc.links:
        url = urlsplit(link)
        if url.scheme or url.netloc:
            continue
        target = ((ROOT / unquote(url.path).lstrip('/')) if url.path.startswith('/') else (path.parent / unquote(url.path))).resolve() if url.path else path
        if target.is_dir():
            target /= 'index.html'
        assert target.is_relative_to(ROOT.resolve()) and target.is_file(), (path, link)
        if url.fragment:
            assert target in docs and url.fragment in docs[target].ids, (path, link)
from xml.etree import ElementTree as ET
rss = ET.parse(ROOT / 'rss.xml')
assert rss.findtext('./channel/item/pubDate') == 'Mon, 29 Jul 2024 00:00:00 GMT' or any(item.findtext('pubDate') == 'Mon, 29 Jul 2024 00:00:00 GMT' for item in rss.findall('./channel/item'))
assert any(item.findtext('link') == 'https://pheo.dev/notes/laravel-queues/' for item in rss.findall('./channel/item'))
sitemap = ET.parse(ROOT / 'sitemap.xml')
assert 'https://pheo.dev/notes/laravel-queues/' in [node.text for node in sitemap.findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
print('OK: static routes, one inline script per page, headings, IDs, local links, RSS and sitemap')
