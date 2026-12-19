import GithubSlugger from 'github-slugger';
import type { HastPluginDefinition, PluginFactoryContext } from 'satteri';
import { markdownElements, noteLocale } from './context.ts';

// Keep readable fragment links in Markdown, but publish headings in document order.
export function noteAnchors({ fileURL }: PluginFactoryContext): HastPluginDefinition | null {
  if (!fileURL || !noteLocale(fileURL)) return null;
  return {
    name: 'note-anchors',
    before(root, ctx) {
      const slugger = new GithubSlugger();
      const sourceIds = new Set(['main', 'language-preference', 'theme-preference']);
      const targets = new Map<string, string>();
      const emptyHeadings: string[] = [];
      const elements = [...markdownElements(root)];

      // Reserve authored IDs and footnotes before resolving links by heading text.
      for (const node of elements) {
        const id = node.properties?.id;
        if (id === undefined) continue;
        if (typeof id !== 'string' || !id || /[\t\n\f\r ]/.test(id))
          throw new Error(`Invalid ID "${id}" in ${fileURL.pathname}`);
        if (sourceIds.has(id)) throw new Error(`Duplicate ID "${id}" in ${fileURL.pathname}`);
        if (/^[1-9]\d*$/.test(id))
          throw new Error(`Numeric ID "${id}" is reserved for headings in ${fileURL.pathname}`);
        sourceIds.add(id);
      }

      let headingNumber = 0;
      for (const node of elements) {
        if (!/^h[1-6]$/.test(node.tagName)) continue;
        const fragment = String(++headingNumber);
        const authored = node.properties?.id;
        ctx.setProperty(node, 'id', fragment);
        if (typeof authored === 'string') {
          targets.set(authored, fragment);
          continue;
        }
        const text = ctx.textContent(node);
        let id = slugger.slug(text);
        while (sourceIds.has(id)) id = slugger.slug(text);
        if (!id) {
          emptyHeadings.push(fragment);
          continue;
        }
        sourceIds.add(id);
        targets.set(id, fragment);
      }

      // Fallbacks for emoji-only headings must not shadow real Markdown slugs.
      let suffix = 0;
      for (const fragment of emptyHeadings) {
        let id;
        do {
          id = suffix === 0 ? 'heading' : 'heading-' + suffix;
          suffix++;
        } while (sourceIds.has(id));
        sourceIds.add(id);
        targets.set(id, fragment);
      }

      const resolveId = (id: string) => targets.get(id) ?? id;
      for (const node of elements) {
        const props = node.properties ?? {};
        if (typeof props.href === 'string' && props.href.startsWith('#') && props.href.length > 1) {
          let fragment = props.href.slice(1);
          let id = fragment;
          try {
            id = decodeURIComponent(fragment);
          } catch {
            // Treat a malformed escape as part of the literal authored ID.
            fragment = fragment.replaceAll('%', '%25');
          }
          if (targets.has(id) || sourceIds.has(id)) {
            ctx.setProperty(node, 'href', '#' + (targets.get(id) ?? fragment));
          }
        }
        for (const key of [
          'ariaActiveDescendant',
          'ariaControls',
          'ariaDescribedBy',
          'ariaDetails',
          'ariaErrorMessage',
          'ariaFlowTo',
          'ariaLabelledBy',
          'ariaOwns',
          'headers',
          'htmlFor',
          'list',
          'form',
          'itemRef',
        ]) {
          const value = props[key];
          if (typeof value === 'string')
            ctx.setProperty(node, key, value.replace(/\S+/g, resolveId));
          else if (Array.isArray(value))
            ctx.setProperty(
              node,
              key,
              value.map((id) => (typeof id === 'string' ? resolveId(id) : id)),
            );
        }
      }
    },
  };
}
