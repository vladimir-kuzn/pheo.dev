from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1] / 'dist'

class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.links = []
        self.references = []
        self.headings = 0
        self.lang = None
        self.scripts = 0
        self.script_sources = []
        self.variants = []
        self.language_links = []
        self.in_title = False
        self.title = ''
        self.description = None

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
        if tag == 'title':
            self.in_title = True
        if tag == 'meta' and attrs.get('name') == 'description':
            self.description = attrs.get('content')
        if 'id' in attrs:
            assert attrs['id'] not in self.ids, f'Duplicate ID: {attrs["id"]}'
            self.ids.add(attrs['id'])
        assert not any(key.startswith('data-i18n') or key == 'data-note-view' for key in attrs), attrs
        if 'note-variant' in attrs.get('class', '').split():
            self.variants.append(attrs.get('lang'))
        if tag == 'a' and attrs.get('hreflang') in ('en', 'ru'):
            self.language_links.append((attrs['href'], attrs['hreflang']))
        for key in ('href', 'src'):
            if key in attrs:
                self.links.append(attrs[key])
        for key in ('aria-describedby', 'aria-labelledby'):
            if key in attrs:
                self.references.extend(attrs[key].split())

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.title += data

docs = {}
for path in ROOT.rglob('*.html'):
    doc = Document()
    source = path.read_text(encoding='utf-8')
    doc.feed(source)
    relative = path.relative_to(ROOT)
    locale = 'ru' if relative.parts[0] == 'ru' else 'en'
    assert doc.headings == 1 and doc.lang == locale, path
    assert doc.title.strip() and doc.description, path
    assert doc.scripts == 1 and not doc.script_sources, 'Expected one inline theme/legacy fragment script'
    assert not any(token in source for token in ("pheo.language", "navigator.languages", "applyLanguage", "data-note-view")), path
    assert set(doc.references) <= doc.ids, (path, doc.references)
    if doc.variants:
        assert doc.variants == [locale], (path, doc.variants)
    docs[path.resolve()] = doc

required = {'index.html', 'notes/index.html', 'notes/laravel-queues/index.html'}
assert {(ROOT / prefix / route).resolve() for prefix in ('', 'ru') for route in required} <= set(docs)
assert not (ROOT / 'en').exists()
assert {doc.lang for doc in docs.values()} == {'en', 'ru'}
for path, doc in docs.items():
    relative = path.relative_to(ROOT.resolve())
    parts = relative.parts[1:] if doc.lang == 'ru' else relative.parts
    assert parts == ('index.html',) or parts[0] == 'notes', path
    for link in doc.links:
        url = urlsplit(link)
        if url.scheme or url.netloc:
            continue
        target = ((ROOT / unquote(url.path).lstrip('/')) if url.path.startswith('/') else (path.parent / unquote(url.path))).resolve() if url.path else path
        if target.is_dir():
            target /= 'index.html'
        assert target.is_relative_to(ROOT.resolve()) and target.is_file(), (path, link)
        if url.fragment:
            assert target in docs and unquote(url.fragment) in docs[target].ids, (path, link)
    for link, locale in doc.language_links:
        target = (ROOT / unquote(urlsplit(link).path).lstrip('/') / 'index.html').resolve()
        assert target in docs and docs[target].lang == locale, (path, link, locale)

en_article = docs[(ROOT / 'notes/laravel-queues/index.html').resolve()]
ru_article = docs[(ROOT / 'ru/notes/laravel-queues/index.html').resolve()]
assert {'en-core-components', 'en-1-jobs', 'en-2-queues', 'en-3-workers', 'en-4-supervisor'} <= en_article.ids
assert {'ru-основные-компоненты', 'ru-1-задачи-jobs', 'ru-2-очереди-queues', 'ru-3-воркеры-workers', 'ru-4-супервизор-supervisor'} <= ru_article.ids
assert not any(id.startswith('ru-') for id in en_article.ids)
assert not any(id.startswith('en-') for id in ru_article.ids)
rss = ET.parse(ROOT / 'rss.xml')
items = rss.findall('./channel/item')
assert any(item.findtext('pubDate') == 'Mon, 29 Jul 2024 00:00:00 GMT' and item.findtext('guid') == 'https://pheo.dev/notes/laravel-queues/' and item.findtext('link') == 'https://pheo.dev/ru/notes/laravel-queues/' for item in items)
for item in items:
    for key in ('link', 'guid'):
        target = urlsplit(item.findtext(key))
        assert target.scheme == 'https' and target.netloc == 'pheo.dev'
        assert (ROOT / target.path.lstrip('/') / 'index.html').resolve() in docs, target
sitemap = ET.parse(ROOT / 'sitemap.xml')
urls = [node.text for node in sitemap.findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
expected = {'https://pheo.dev/'} | {'https://pheo.dev/' + path.parent.relative_to(ROOT.resolve()).as_posix() + '/' for path in docs if path.parent != ROOT.resolve()}
assert set(urls) == expected and len(urls) == len(expected), urls
print('OK: localized static routes, one inline script, headings, IDs/ARIA, links, RSS GUID and sitemap')
