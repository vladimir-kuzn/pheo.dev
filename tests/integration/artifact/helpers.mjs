import assert from 'node:assert/strict';

export function one(values, label) {
  assert.equal(values.length, 1, label);
  return values[0];
}

export function decodeLink(value, from, link) {
  try {
    return decodeURIComponent(value);
  } catch (cause) {
    throw new Error('Malformed URL encoding: ' + from + ' ' + link, { cause });
  }
}
