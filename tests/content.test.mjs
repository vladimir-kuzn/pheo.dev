import { projectVersions, projectSchema } from '../src/data/project-model.ts';
import { linkNotes, parseRelations } from '../src/data/relations.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupNotes, version, parseNoteId } from '../src/data/note-model.ts';
import { isDateOnly, noteSchema, validateRawDates } from '../src/data/note-schema.ts';

const entry = (id, overrides = {}) => ({
  id,
  data: {
    title: 'Fixture',
    description: 'Fixture description',
    publishedAt: new Date('2024-07-29T00:00:00Z'),
    updatedAt: null,
    tags: [],
    draft: false,
    translated: false,
    ...overrides,
  },
});

test('grouping validates every path, including drafts, and rejects ambiguous originals', () => {
  assert.throws(() => groupNotes([entry('Bad/en', { draft: true })]), /Invalid note path/);
  assert.throws(() => groupNotes([entry('x/fr')]), /Invalid note path/);
  assert.throws(
    () => groupNotes([entry('x/en'), entry('x/en', { draft: true })]),
    /Duplicate note language/,
  );
  assert.throws(
    () => groupNotes([entry('x/en'), entry('x/ru')]),
    /exactly one published original; found 2/,
  );
  assert.throws(
    () => groupNotes([entry('x/en', { translated: true })]),
    /exactly one published original; found 0/,
  );
  assert.throws(
    () => groupNotes([entry('x/ru', { draft: true }), entry('x/en', { translated: true })]),
    /found 0/,
  );
  assert.throws(
    () =>
      groupNotes([
        entry('x/en'),
        entry('x/ru', { draft: true, publishedAt: new Date('2024-08-01') }),
      ]),
    /share publishedAt/,
  );
  assert.deepEqual(
    groupNotes([entry('x/en', { draft: true }), entry('x/ru', { draft: true })]),
    [],
  );
});

test('published originals and locale selection are deterministic', () => {
  const ru = entry('x/ru');
  const en = entry('x/en', { translated: true });
  const [note] = groupNotes([en, ru]);
  assert.equal(note.originalEntry, ru);
  assert.equal(note.originalLocale, 'ru');
  assert.deepEqual(version(note, 'en'), { entry: en, locale: 'en' });
  assert.deepEqual(version(groupNotes([ru])[0], 'en'), { entry: ru, locale: 'ru' });
  assert.deepEqual(
    groupNotes([
      entry('z/en'),
      entry('a/en'),
      entry('b/en', { publishedAt: new Date('2024-08-01') }),
    ]).map((n) => n.slug),
    ['b', 'a', 'z'],
  );
  assert.deepEqual(parseNoteId('laravel-queues/ru'), { slug: 'laravel-queues', locale: 'ru' });
});

test('strict frontmatter schema preserves calendar dates and rejects invalid fields', () => {
  const valid = {
    title: 'Valid',
    description: 'Description',
    publishedAt: '2024-02-29',
    updatedAt: null,
    tags: [' PHP ', 'Cafe\u0301'],
  };
  const data = noteSchema.parse(valid);
  assert.equal(data.publishedAt.toISOString(), '2024-02-29T00:00:00.000Z');
  assert.deepEqual(data.tags, ['PHP', 'Café']);
  assert.equal(data.draft, false);
  assert.equal(data.translated, false);
  for (const value of ['2024-02-30', '2023-02-29', '2024-13-01', '2024-2-01', '0000-01-01']) {
    assert.equal(isDateOnly(value), false);
    assert.equal(noteSchema.safeParse({ ...valid, publishedAt: value }).success, false);
  }
  for (const fields of [
    { title: ' ' },
    { description: '' },
    { extra: true },
    { draft: 'false' },
    { translated: 1 },
    { tags: ['PHP', ' php '] },
    { tags: ['Café', 'Cafe\u0301'] },
    { updatedAt: '2024-02-28' },
    { publishedAt: new Date('2024-02-29T12:00:00Z') },
  ]) {
    assert.equal(noteSchema.safeParse({ ...valid, ...fields }).success, false);
  }
});

test('raw YAML date checks reject normalization before schema validation', () => {
  const source = (date, update = 'null') =>
    '---\npublishedAt: ' + date + '\nupdatedAt: ' + update + '\n---\n\nText\n';
  validateRawDates(source('2024-02-29'), 'valid/en.md');
  validateRawDates(source('"2024-02-29"', '2024-03-01'), 'valid/en.md');
  assert.throws(
    () => validateRawDates(source('2024-02-30'), 'invalid/en.md'),
    /invalid\/en.md: publishedAt/,
  );
  assert.throws(
    () => validateRawDates(source('2024-02-29T00:00:00Z'), 'invalid/en.md'),
    /publishedAt/,
  );
  assert.throws(
    () => validateRawDates(source('2024-02-29', '2024-02-31'), 'invalid/en.md'),
    /updatedAt/,
  );
});

test('relations apply to all translations, allow shared notes and hide drafts', () => {
  const notes = linkNotes(
    [
      entry('shared/en'),
      entry('shared/ru', { translated: true }),
      entry('draft/en', { draft: true }),
      entry('other/ru'),
      entry('free/en'),
    ],
    [{ slug: 'a' }, { slug: 'b' }],
    parseRelations('a: [shared, draft, other]\nb: [shared]'),
  );
  assert.deepEqual(
    notes.map((n) => [n.slug, n.projectSlugs]),
    [
      ['free', []],
      ['other', ['a']],
      ['shared', ['a', 'b']],
    ],
  );
  assert.deepEqual(Object.keys(notes[2].versions), ['en', 'ru']);
});

test('relations reject malformed YAML, duplicate links and missing targets', () => {
  for (const text of ['a: [', 'a: [n]\na: []', 'a: n', 'a: [n/ru]', 'a: [1]', '[]']) {
    assert.throws(() => parseRelations(text), /relations.yaml/);
  }
  const link = (text) => linkNotes([entry('n/en')], [{ slug: 'a' }], parseRelations(text));
  assert.throws(() => link('a: [n,n]'), /duplicate link a → n/);
  assert.throws(() => link('b: [n]'), /unknown project b/);
  assert.throws(() => link('a: [missing]'), /unknown note missing for a/);
  assert.deepEqual(link('{}')[0].projectSlugs, []);
});

test('projects require unique slugs, exact translation pairs and strict frontmatter', () => {
  const project = { slug: 'pheo-dev' };
  const en = { id: 'pheo-dev/en' };
  const ru = { id: 'pheo-dev/ru' };
  assert.equal(projectVersions([project], [en, ru]).get(ru.id), ru);
  assert.throws(() => projectVersions([project, project], [en, ru]), /Duplicate project/);
  assert.throws(() => projectVersions([{ slug: 'Bad' }], []), /Invalid project/);
  assert.throws(
    () => projectVersions([project], [en]),
    /Missing project translations: pheo-dev\/ru/,
  );
  for (const id of ['extra/en', 'pheo-dev/fr', 'pheo-dev/en', 'pheo-dev/subdir/en']) {
    assert.throws(() => projectVersions([project], [en, ru, { id }]), /Unexpected project file/);
  }
  for (const data of [
    { title: ' ' },
    { title: 'Website', intro: '' },
    { title: 'Website', notes: [] },
  ]) {
    assert.equal(projectSchema.safeParse(data).success, false);
  }
});
