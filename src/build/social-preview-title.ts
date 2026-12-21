const maxLines = 3;
const minSize = 54;
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

function wrapTitle(words: string[], fits: (text: string) => boolean) {
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? line + ' ' + word : word;
    if (line && !fits(candidate)) {
      lines.push(line);
      if (lines.length === maxLines) return [...lines, word];
      line = word;
    } else {
      line = candidate;
    }
  }
  return [...lines, line];
}

export function fitTitle(
  title: string,
  maxWidth: number,
  measureAtSize: (size: number) => (text: string) => number,
) {
  // Normal and narrow non-breaking spaces keep a number and its unit together.
  const words = title.trim().split(/[^\S\u00a0\u202f]+/u);
  for (let size = 86; size >= minSize; size -= 4) {
    const measure = measureAtSize(size);
    const fits = (text: string) => measure(text) <= maxWidth;
    const lines = wrapTitle(words, fits);
    const firstWide = lines.findIndex((line) => !fits(line));
    if (lines.length <= maxLines && firstWide === -1) return { lines, size };
    if (size === minSize) {
      const last = firstWide < 0 ? maxLines - 1 : Math.min(firstWide, maxLines - 1);
      let ending = '';
      for (const { segment } of graphemes.segment(lines[last] ?? '')) {
        if (!fits(ending + segment + '…')) break;
        ending += segment;
      }
      return { lines: [...lines.slice(0, last), ending.trimEnd() + '…'], size };
    }
  }
  throw new Error('Could not lay out the social preview title');
}
