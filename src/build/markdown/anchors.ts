import type { HastPluginDefinition, MdastPluginDefinition, PluginFactoryContext } from 'satteri';
import { markdownElements, noteLocale } from './context.ts';

// Strip the marker before counting words or collecting the table of contents.
export function headingAnchors({ fileURL }: PluginFactoryContext): MdastPluginDefinition | null {
  if (!fileURL || !noteLocale(fileURL)) return null;
  return {
    name: 'heading-anchors',
    heading(node, ctx) {
      const last = node.children.at(-1);
      const marker = last?.type === 'text' && /\s+\{#([^{}\s]+)\}$/.exec(last.value);
      if (!marker)
        throw new Error(
          `Expected {#anchor} after heading "${ctx.textContent(node)}" in ${fileURL.pathname}`,
        );
      const title = marker.input.slice(0, marker.index);
      if (/\{#[^{}\s]+\}$/.test(title))
        throw new Error(
          `Multiple anchors on heading "${ctx.textContent(node)}" in ${fileURL.pathname}`,
        );
      ctx.setField(last, 'value', title);
      ctx.setField(node, 'data', { ...node.data, hProperties: { id: marker[1] } });
    },
  };
}

// Check the final tree so authored HTML and generated footnotes share the same namespace.
export function noteAnchors({ fileURL }: PluginFactoryContext): HastPluginDefinition | null {
  if (!fileURL || !noteLocale(fileURL)) return null;
  return {
    name: 'note-anchors',
    before(root) {
      const ids = new Set(['main', 'language-preference', 'theme-preference']);
      for (const node of markdownElements(root)) {
        const id = node.properties?.id;
        const heading = /^h[1-6]$/.test(node.tagName);
        if (id === undefined && !heading) continue;
        if (typeof id !== 'string' || !id || /[\t\n\f\r ]/.test(id))
          throw new Error(`Invalid ID "${id}" in ${fileURL.pathname}`);
        if (heading && !/^(?!(?:en|ru)-)[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id))
          throw new Error(`Invalid heading anchor "${id}" in ${fileURL.pathname}`);
        if (ids.has(id)) throw new Error(`Duplicate ID "${id}" in ${fileURL.pathname}`);
        ids.add(id);
      }
    },
  };
}
