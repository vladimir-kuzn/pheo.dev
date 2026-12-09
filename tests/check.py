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
assert set(docs) == {(ROOT / 'index.html').resolve()}, 'Expected one static page'
assert {doc.lang for doc in docs.values()} == {'en'}
for path, doc in docs.items():
    for link in doc.links:
        url = urlsplit(link)
        if url.scheme or url.netloc:
            continue
        target = (path.parent / unquote(url.path)).resolve() if url.path else path
        if target.is_dir():
            target /= 'index.html'
        assert target.is_relative_to(ROOT.resolve()) and target.is_file(), (path, link)
        if url.fragment:
            assert target in docs and url.fragment in docs[target].ids, (path, link)
print('OK: one static page, one inline script, headings, IDs and local links')
