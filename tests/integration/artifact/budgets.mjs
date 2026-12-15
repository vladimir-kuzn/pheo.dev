import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const gzip = (value) => gzipSync(value, { level: 9 }).length;

export function validateBudgets({ indexable, files, root }) {
  // Measure every published page, including articles outside the Lighthouse sample.
  for (const [route, doc] of indexable) {
    const home = route === '/' + doc.lang + '/';
    const content = home ? null : doc.variants.length ? doc.prose : doc.noteList;
    // Remove only the variable inner markup, retaining the exact emitted shell bytes.
    const shell = content
      ? doc.source.slice(0, content.startTag.endOffset) +
        doc.source.slice(content.endTag.startOffset)
      : doc.source;
    const htmlGzip = gzip(doc.source);
    const shellGzip = home ? htmlGzip : gzip(shell);
    const jsGzip = gzip(doc.scripts.join('\n'));
    const cssGzip = gzip(doc.inlineStyles.join('\n'));
    console.log(JSON.stringify({ route, htmlGzip, shellGzip, jsGzip, cssGzip }));
    assert(jsGzip <= 3 * 1024, 'JS budget: ' + route);
    assert(cssGzip <= 4 * 1024, 'CSS budget: ' + route);
    if (home) assert(htmlGzip <= 15 * 1024, 'HTML budget: ' + route);
    else assert(shellGzip <= 12 * 1024, 'HTML shell budget: ' + route);
  }

  // Count files once across the artifact, including metadata images and lazy assets.
  const image = /\.(?:svg|png|webp|jpe?g|ico)$/i;
  const assets = files.filter((path) => image.test(path) || /\.(?:css|woff2?)$/i.test(path));
  let assetBytes = 0;
  for (const path of assets) {
    const bytes = statSync(path).size;
    if (image.test(path)) {
      assert(bytes <= 256 * 1024, 'Image budget: ' + relative(root, path) + ' ' + bytes);
    }
    assetBytes += bytes;
  }
  console.log(JSON.stringify({ assetFiles: assets.length, assetBytes }));
}
