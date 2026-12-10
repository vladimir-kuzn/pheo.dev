import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupNotes, original, version, formatDate, readingMinutes, parseNoteId } from '../src/data/note-model.ts';
import { homeUrl, noteUrl, legacyNoteUrl } from '../src/i18n/routes.ts';
import { absoluteUrl } from '../src/utils/url.ts';
import { xml } from '../src/utils/xml.ts';
import { SITE_ORIGIN } from '../src/config/site.ts';

const entry = (id, overrides = {}, body = '') => ({
  id, body, data: {
    title: 'Fixture', description: 'Fixture description', publishedAt: new Date('2024-07-29T00:00:00Z'),
    updatedAt: null, tags: [], draft: false, translated: false, ...overrides,
  },
});

test('grouping validates every path, including drafts, and rejects ambiguous originals', () => {
  assert.throws(() => groupNotes([entry('Bad/en', { draft: true })]), /Invalid note path/);
  assert.throws(() => groupNotes([entry('x/fr')]), /Invalid note path/);
  assert.throws(() => groupNotes([entry('x/en'), entry('x/en', { draft: true })]), /Duplicate note language/);
  assert.throws(() => groupNotes([entry('x/en'), entry('x/ru')]), /exactly one published original; found 2/);
  assert.throws(() => groupNotes([entry('x/en', { translated: true })]), /exactly one published original; found 0/);
  assert.throws(() => groupNotes([entry('x/ru', { draft: true }), entry('x/en', { translated: true })]), /found 0/);
  assert.throws(() => groupNotes([entry('x/en'), entry('x/ru', { draft: true, publishedAt: new Date('2024-08-01') })]), /share publishedAt/);
  assert.deepEqual(groupNotes([entry('x/en', { draft: true }), entry('x/ru', { draft: true })]), []);
});

test('published originals and locale selection are deterministic', () => {
  const ru = entry('x/ru');
  const en = entry('x/en', { translated: true });
  const [note] = groupNotes([en, ru]);
  assert.equal(original(note), ru);
  assert.equal(note.originalLocale, 'ru');
  assert.deepEqual(version(note, 'en'), { entry: en, locale: 'en' });
  assert.deepEqual(version(groupNotes([ru])[0], 'en'), { entry: ru, locale: 'ru' });
  assert.deepEqual(groupNotes([entry('z/en'), entry('a/en'), entry('b/en', { publishedAt: new Date('2024-08-01') })]).map(n => n.slug), ['b','a','z']);
  assert.deepEqual(parseNoteId('laravel-queues/ru'), { slug: 'laravel-queues', locale: 'ru' });
});

test('dates, reading time and paths preserve public contracts', () => {
  assert.equal(formatDate(new Date('2024-07-29T00:00:00Z'), 'en'), '29 Jul 2024');
  assert.equal(readingMinutes(entry('x/en', {}, 'word '.repeat(201))), 2);
  assert.equal(readingMinutes(entry('x/en', {}, '\x60\x60\x60php\n' + 'word '.repeat(1000) + '\n\x60\x60\x60')), 1);
  assert.equal(homeUrl('en'), '/en/');
  assert.equal(noteUrl('ru', 'laravel-queues'), '/ru/notes/laravel-queues/');
  assert.equal(legacyNoteUrl('laravel-queues'), '/notes/laravel-queues/');
  assert.throws(() => noteUrl('en', '../evil'), /Invalid note slug/);
  assert.throws(() => homeUrl('fr'), /Unsupported locale/);
});

test('absolute URL and XML helpers reject malformed data and escape special characters', () => {
  const site = new URL(SITE_ORIGIN);
  assert.equal(absoluteUrl(site, '/en/'), SITE_ORIGIN + '/en/');
  for (const path of ['//evil.example/', 'https://evil.example/', '/\\evil.example/']) {
    assert.throws(() => absoluteUrl(site, path));
  }
  assert.throws(() => absoluteUrl(new URL('https://evil.example'), '/en/'));
  assert.throws(() => absoluteUrl(undefined, '/en/'));
  assert.equal(xml('&<>"\' 😀'), '&amp;&lt;&gt;&quot;&apos; 😀');
  assert.throws(() => xml(String.fromCharCode(0)), /Invalid XML/);
});
