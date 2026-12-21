import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { loadPreviewArtwork, renderSocialPreview } from '../../../src/build/social-preview.ts';
import { previewLabels } from './seo.mjs';

async function decodePreview(bytes, path) {
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', path);
  assert.equal(bytes.subarray(12, 16).toString(), 'IHDR', path);
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1200, 630], path);
  const image = await loadImage(bytes).catch((cause) => {
    throw new Error('Cannot decode preview: ' + path, { cause });
  });
  assert.deepEqual([image.width, image.height], [1200, 630], path);
  return image;
}

// The brightest background pixels are well below either text color.
function hasText(pixels) {
  let bright = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] >= 140 && pixels[i + 3] === 255) bright++;
    if (bright >= 16) return true;
  }
  return false;
}

export async function validatePreviews({ pages, files, file, preview }) {
  const shared = readFileSync(file(preview));
  assert.deepEqual(shared, readFileSync('public' + preview));
  assert(shared.length < 100_000, 'Shared preview budget: ' + shared.length);
  await decodePreview(shared, preview);

  const previewFiles = new Set([file(preview)]);
  const background = await loadPreviewArtwork(
    readFileSync('src/build/social-preview-background.png'),
  );
  const canvas = createCanvas(1200, 630);
  const ctx = canvas.getContext('2d');
  const labels = new Map();
  for (const [route, doc] of pages) {
    const match = /^\/(en|ru)\/(notes|projects)\/[^/]+\/$/.exec(route);
    if (!match) continue;
    const [, locale, section] = match;
    const path = file(route + 'social-preview.png');
    previewFiles.add(path);
    const card = readFileSync(path);
    assert(!card.equals(shared), 'Generic image reused: ' + route);
    ctx.clearRect(0, 0, 1200, 630);
    ctx.drawImage(await decodePreview(card, path), 0, 0);
    assert(hasText(ctx.getImageData(80, 180, 1040, 360).data), 'Missing preview title: ' + route);

    // Compare only the section label so different article titles cannot hide a missing translation.
    const label = Buffer.from(ctx.getImageData(800, 70, 320, 90).data);
    assert(hasText(label), 'Missing preview label: ' + route);
    const key = locale + '/' + section;
    const other = (locale === 'en' ? 'ru' : 'en') + '/' + section;
    if (labels.has(other))
      assert(!label.equals(labels.get(other)), 'Untranslated preview label: ' + route);
    if (labels.has(key))
      assert(label.equals(labels.get(key)), 'Inconsistent preview label: ' + route);
    labels.set(key, label);

    // Derive the artwork from the page and route independently of the endpoint's props.
    const expected = renderSocialPreview(background, doc.h1, previewLabels[locale][section]);
    assert(canvas.data().equals(expected.data()), 'Preview does not match page: ' + route);
  }
  assert.deepEqual(
    new Set(files.filter((path) => basename(path) === 'social-preview.png')),
    previewFiles,
    'Exact social preview inventory',
  );
}
