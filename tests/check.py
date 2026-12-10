import json
from struct import unpack
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote
from xml.etree import ElementTree as ET

REPO = Path(__file__).resolve().parents[1]
ROOT = REPO / 'dist'
assert (ROOT / 'robots.txt').read_text() == (REPO / 'public/robots.txt').read_text()
domain = (REPO / 'CNAME').read_text().strip()
assert domain == 'pheo.dev', domain
origin = 'https://' + domain
assert f'Sitemap: {origin}/sitemap.xml' in (ROOT / 'robots.txt').read_text().splitlines()
for readme in ('README.md', 'README.ru.md'):
    assert (REPO / readme).read_text(encoding='utf-8').splitlines()[0] == '# ' + domain, readme
for artifact in ROOT.rglob('*'):
    if artifact.is_file():
        assert artifact == ROOT / 'version.json' or artifact.suffix.lower() in {'.html', '.xml', '.svg', '.txt', '.css', '.png', '.webp', '.jpg', '.jpeg', '.ico', '.woff', '.woff2'}, ('Unexpected production artifact', artifact)
        assert not any(part in {'node_modules', 'src', '.astro', 'tests'} for part in artifact.relative_to(ROOT).parts), artifact

preview_path = '/assets/social-preview.png'
preview = (ROOT / preview_path.lstrip('/')).read_bytes()
assert preview == (REPO / 'public' / preview_path.lstrip('/')).read_bytes()
assert preview[:8] == b'\x89PNG\r\n\x1a\n'
assert preview[12:16] == b'IHDR' and unpack('>II', preview[16:24]) == (1200, 630)
assert len(preview) < 100_000, len(preview)

def check_preview(doc, locale):
    alt = {'en': 'pheo.dev on a graphite background', 'ru': 'pheo.dev на графитовом фоне'}[locale]
    for key, value in {
        'og:image': origin + preview_path,
        'og:image:type': 'image/png',
        'og:image:width': '1200',
        'og:image:height': '630',
        'og:image:alt': alt,
        'twitter:card': 'summary_large_image',
        'twitter:image': origin + preview_path,
        'twitter:image:alt': alt,
    }.items():
        assert doc.metadata.get(key) == [value], (doc.canonical, key)
    assert not any(urlsplit(link).path == preview_path for link in doc.links)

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
        self.canonical = None
        self.robots = None
        self.refresh = None
        self.alternates = {}
        self.metadata = {}
        self.jsonld = []
        self.ld_buffer = None
        self.dates = []
        self.h1_text = ''
        self.in_h1 = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'script':
            if attrs.get('type') == 'application/ld+json':
                assert 'src' not in attrs
                self.ld_buffer = ''
            else:
                self.scripts += 1
                if 'src' in attrs:
                    self.script_sources.append(attrs['src'])
        if tag == 'html':
            self.lang = attrs.get('lang')
        if tag == 'h1':
            self.headings += 1
            self.in_h1 = True
        if tag == 'title':
            self.in_title = True
        if tag == 'meta' and attrs.get('name') == 'description':
            self.description = attrs.get('content')
        if tag == 'link' and attrs.get('rel') == 'canonical':
            assert self.canonical is None
            self.canonical = attrs.get('href')
        if tag == 'link' and attrs.get('rel') == 'alternate' and 'hreflang' in attrs:
            lang = attrs['hreflang']
            assert lang not in self.alternates, lang
            self.alternates[lang] = attrs['href']
        if tag == 'meta':
            key = attrs.get('property') or attrs.get('name')
            if key and key.startswith(('og:', 'article:', 'twitter:')):
                self.metadata.setdefault(key, []).append(attrs['content'])
        if tag == 'time' and 'datetime' in attrs:
            self.dates.append(attrs['datetime'])
        if tag == 'meta' and attrs.get('name') == 'robots':
            self.robots = attrs.get('content')
        if tag == 'meta' and attrs.get('http-equiv') == 'refresh':
            self.refresh = attrs.get('content')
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
        if tag == 'h1':
            self.in_h1 = False
        if tag == 'script' and self.ld_buffer is not None:
            self.jsonld.append(json.loads(self.ld_buffer))
            self.ld_buffer = None

    def handle_data(self, data):
        if self.in_title:
            self.title += data
        if self.in_h1:
            self.h1_text += data
        if self.ld_buffer is not None:
            self.ld_buffer += data

docs = {}
for path in ROOT.rglob('*.html'):
    doc = Document()
    source = path.read_text(encoding='utf-8')
    doc.feed(source)
    relative = path.relative_to(ROOT)
    locale = relative.parts[0] if relative.parts[0] in ('en', 'ru') else None
    is_error = relative.parts == ('404.html',)
    assert doc.headings == 1 and doc.title.strip() and doc.description and doc.canonical, path
    assert not doc.script_sources
    assert doc.scripts == (0 if is_error else 1), path
    if is_error:
        assert doc.lang == 'en' and doc.robots == 'noindex,follow', path
        assert doc.canonical == origin + '/404.html' and not doc.refresh, path
        assert not doc.alternates and not doc.jsonld and not doc.metadata and not doc.variants, path
        assert {'/en/', '/ru/', '/en/notes/', '/ru/notes/'} <= set(doc.links), path
    elif locale:
        assert doc.lang == locale and doc.description, path
        assert doc.canonical == origin + '/' + relative.parent.as_posix() + '/', path
        assert doc.robots != 'noindex,follow' and doc.refresh is None, path
        assert '--theme-bg-light:#fafafa;--theme-bg-dark:#141414' in source, path
        assert 'installTheme' in source and 'rememberLanguageLinks' in source, path
        assert 'installRedirect' not in source, path
        assert not any(token in source for token in ('navigator.languages', 'applyLanguage', 'data-note-view', 'location.replace')), path
    else:
        assert not doc.jsonld, path
        if relative.parts == ('index.html',):
            check_preview(doc, 'en')
        else:
            assert not doc.metadata, path
        assert relative.parts == ('index.html',) or relative.parts[0] == 'notes', path
        assert doc.robots == 'noindex,follow' and doc.canonical and doc.refresh, path
        assert 'location.replace' in source and not doc.variants, path
        assert 'installRedirect' in source and 'installTheme' not in source, path
    assert set(doc.references) <= doc.ids, (path, doc.references)
    assert 'require(' not in source and 'typescript.js' not in source, path
    if doc.variants:
        assert doc.variants == [locale], (path, doc.variants)
    docs[path.resolve()] = doc

required = {'index.html', 'notes/index.html', 'notes/laravel-queues/index.html'}
assert {(ROOT / prefix / route).resolve() for prefix in ('en', 'ru') for route in required} <= set(docs)
assert {(ROOT / route).resolve() for route in required} <= set(docs)
assert {doc.lang for doc in docs.values()} == {'en', 'ru'}
assert (ROOT / '404.html').resolve() in docs
for path, doc in docs.items():
    relative = path.relative_to(ROOT.resolve())
    parts = relative.parts[1:] if relative.parts[0] in ('en', 'ru') else relative.parts
    assert parts in (('index.html',), ('404.html',)) or parts[0] == 'notes', path
    if doc.refresh:
        destination = doc.refresh.split('url=', 1)[1]
        target = (ROOT / destination.lstrip('/') / 'index.html').resolve()
        assert target in docs and not docs[target].refresh, (path, destination)
        assert doc.canonical == origin + destination, path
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

en_article = docs[(ROOT / 'en/notes/laravel-queues/index.html').resolve()]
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
expected = {doc.canonical for doc in docs.values() if not doc.refresh and doc.robots != 'noindex,follow'}
assert set(urls) == expected and len(urls) == len(expected), urls
for locale in ('en', 'ru'):
    feed = ET.parse(ROOT / locale / 'rss.xml')
    channel = feed.find('channel')
    assert channel.findtext('language') == locale
    assert channel.findtext('link') == f'https://pheo.dev/{locale}/notes/'
    assert channel.find('{http://www.w3.org/2005/Atom}link').get('href') == f'https://pheo.dev/{locale}/rss.xml'
    links = []
    for item in channel.findall('item'):
        link = item.findtext('link')
        assert link == item.findtext('guid') and link.startswith(f'https://pheo.dev/{locale}/notes/')
        target = (ROOT / urlsplit(link).path.lstrip('/') / 'index.html').resolve()
        assert target in docs and docs[target].lang == locale and not docs[target].refresh
        links.append(link)
    assert len(links) == len(set(links))
    assert set(links) == {doc.canonical for doc in docs.values() if not doc.refresh and doc.lang == locale and doc.variants}

# Validate metadata on every actual canonical HTML page. Alternate clusters
# follow the static route inventory, never the existence of a source filename.
indexable = {doc.canonical: doc for doc in docs.values()
             if not doc.refresh and doc.robots != 'noindex,follow'}
root_doc = docs[(ROOT / 'index.html').resolve()]
root_alternates = {'en': origin + '/en/', 'ru': origin + '/ru/', 'x-default': origin + '/'}
assert root_doc.alternates == root_alternates
english_home = indexable[origin + '/en/']
for key in ('og:title', 'og:description', 'og:url', 'og:site_name', 'og:type',
            'og:locale', 'og:locale:alternate', 'twitter:title', 'twitter:description'):
    assert root_doc.metadata[key] == english_home.metadata[key], key
for canonical, doc in indexable.items():
    locale = doc.lang
    check_preview(doc, locale)
    suffix = urlsplit(canonical).path.removeprefix('/' + locale + '/')
    equivalents = {language: origin + '/' + language + '/' + suffix
                   for language in ('en', 'ru')
                   if origin + '/' + language + '/' + suffix in indexable}
    xdefault = origin + '/' if not suffix else equivalents.get('en', canonical)
    alternates = {**equivalents, 'x-default': xdefault}
    assert doc.alternates == alternates, (canonical, doc.alternates)
    for language, alternate in equivalents.items():
        assert indexable[alternate].lang == language
        assert indexable[alternate].alternates == alternates
    for key, value in {
        'og:title': doc.title,
        'og:description': doc.description,
        'og:url': canonical,
        'og:site_name': domain,
        'og:type': 'article' if doc.variants else 'website',
        'og:locale': {'en': 'en_GB', 'ru': 'ru_RU'}[locale],
        'twitter:card': 'summary_large_image',
        'twitter:title': doc.title,
        'twitter:description': doc.description,
    }.items():
        assert doc.metadata.get(key) == [value], (canonical, key, doc.metadata.get(key))
    assert doc.metadata.get('og:locale:alternate', []) == [
        {'en': 'en_GB', 'ru': 'ru_RU'}[language]
        for language in equivalents if language != locale
    ]
    if not suffix or doc.variants:
        assert len(doc.jsonld) == 1 and doc.jsonld[0]['@context'] == 'https://schema.org', canonical
        graph = {node['@type']: node for node in doc.jsonld[0]['@graph']}
        dictionary = json.loads((REPO / 'src/i18n' / (locale + '.json')).read_text())
        page = graph['BlogPosting' if doc.variants else 'ProfilePage']
        assert page['url'] == canonical and page['inLanguage'] == locale
        assert page['description'] == doc.description
        person = page['author' if doc.variants else 'mainEntity']
        assert person['@type'] == 'Person' and person['name'] == dictionary['name']
        assert person['url'] == origin + '/' + locale + '/'
        assert person['sameAs'] == ['https://github.com/vladimir-kuzn']
        if doc.variants:
            assert set(graph) == {'BlogPosting'}
            assert page['headline'] == doc.h1_text.strip()
            assert page['mainEntityOfPage'] == canonical
            assert page['datePublished'] == doc.dates[0]
            assert doc.metadata['article:published_time'] == [doc.dates[0]]
            assert page['keywords'] == doc.metadata.get('article:tag', [])
            if len(doc.dates) > 1:
                assert page['dateModified'] == doc.dates[1]
                assert doc.metadata['article:modified_time'] == [doc.dates[1]]
            else:
                assert 'dateModified' not in page and 'article:modified_time' not in doc.metadata
        else:
            assert set(graph) == {'WebSite', 'ProfilePage'}
            assert graph['WebSite']['url'] == origin + '/'
            assert graph['WebSite']['inLanguage'] == ['en', 'ru']
            assert page['name'] == doc.title and person['jobTitle'] == dictionary['role']
    else:
        assert not doc.jsonld, canonical

assert root_doc.robots == 'noindex,follow'
assert not any(doc.alternates for doc in docs.values() if doc.refresh and doc is not root_doc)

print('OK: symmetric routes, redirects, 404, links/ARIA, RSS/sitemap, canonical, hreflang and structured metadata')
