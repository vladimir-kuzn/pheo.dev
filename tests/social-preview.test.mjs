import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitTitle } from '../src/build/social-preview-title.ts';

// Fixed-width metrics keep line breaks independent of installed fonts.
const measureAtSize = (size) => (text) => Array.from(text).length * size;

test('preview titles wrap on whitespace and use the largest fitting font', () => {
  assert.deepEqual(fitTitle('  Один   два\nтри  ', 4 * 86, measureAtSize), {
    lines: ['Один', 'два', 'три'],
    size: 86,
  });
  assert.deepEqual(fitTitle('one two red fox', 7 * 70, measureAtSize), {
    lines: ['one two', 'red fox'],
    size: 70,
  });
});

test('preview titles keep units with their numbers across non-breaking spaces', () => {
  for (const space of ['\u00a0', '\u202f']) {
    const speed = '100' + space + 'Мбит/с';
    assert.deepEqual(fitTitle('Скорость до ' + speed, 15 * 86, measureAtSize), {
      lines: ['Скорость до', speed],
      size: 86,
    });
  }
});

test('preview titles ellipsize only overflowing lines at the minimum font size', () => {
  assert.deepEqual(fitTitle('one two six ten', 3 * 54, measureAtSize), {
    lines: ['one', 'two', 'si…'],
    size: 54,
  });
  assert.deepEqual(fitTitle('one two six', 3 * 54, measureAtSize), {
    lines: ['one', 'two', 'six'],
    size: 54,
  });
  assert.deepEqual(fitTitle('API ' + 'я'.repeat(100) + ' end', 5 * 54, measureAtSize), {
    lines: ['API', 'яяяя…'],
    size: 54,
  });
});

test('preview truncation keeps combining marks and emoji sequences intact', () => {
  for (const cluster of ['e\u0301', '👩‍💻']) {
    const title = 'abc' + cluster + 'defghijkl';
    assert.deepEqual(fitTitle(title, 5 * 54, measureAtSize).lines, ['abc…']);
    const width = (4 + Array.from(cluster).length) * 54;
    assert.deepEqual(fitTitle(title, width, measureAtSize).lines, ['abc' + cluster + '…']);
  }
});
