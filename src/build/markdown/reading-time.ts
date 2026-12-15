import type { MdastPluginDefinition, PluginFactoryContext } from 'satteri';
import { noteLocale } from './context.ts';

export function noteReadingTime({ fileURL }: PluginFactoryContext): MdastPluginDefinition | null {
  if (!fileURL || !noteLocale(fileURL)) return null;
  let words = 0;
  const count = (text: string) => {
    words += (text.match(/[\p{L}\p{N}]+/gu) ?? []).length;
  };
  return {
    name: 'note-reading-time',
    text(node) {
      count(node.value);
    },
    inlineCode(node) {
      count(node.value);
    },
    after(_root, ctx) {
      if (!ctx.data.astro) throw new Error('Missing Astro metadata for ' + fileURL.pathname);
      ctx.data.astro.frontmatter.readingMinutes = Math.max(1, Math.ceil(words / 200));
    },
  };
}
