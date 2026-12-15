import GithubSlugger from 'github-slugger';
import type { HastPluginDefinition, PluginFactoryContext } from 'satteri';
import { markdownElements, noteLocale, type Element } from './context.ts';

// Preserve published locale-prefixed heading and Markdown reference IDs.
export function noteAnchors({ fileURL }: PluginFactoryContext): HastPluginDefinition | null {
  const locale = noteLocale(fileURL);
  if (!fileURL || !locale) return null;
  return {
    name: 'note-anchors',
    before(root, ctx) {
      const slugger = new GithubSlugger();
      const prefix = locale + '-';
      const unprefixedIds = new Set<string>();
      const emptyHeadings: Readonly<Element>[] = [];
      const elements = [...markdownElements(root)];

      // Authored targets and footnotes own their IDs regardless of document order.
      for (const node of elements) {
        const id = node.properties?.id;
        if (id === undefined) continue;
        if (typeof id !== 'string' || !id || /[\t\n\f\r ]/.test(id))
          throw new Error(`Invalid ID "${id}" in ${fileURL.pathname}`);
        if (unprefixedIds.has(id)) throw new Error(`Duplicate ID "${id}" in ${fileURL.pathname}`);
        unprefixedIds.add(id);
        ctx.setProperty(node, 'id', prefix + id);
      }

      for (const node of elements) {
        if (node.properties?.id || !/^h[1-6]$/.test(node.tagName)) continue;
        const text = ctx.textContent(node);
        let id = slugger.slug(text);
        while (unprefixedIds.has(id)) id = slugger.slug(text);
        if (!id) {
          emptyHeadings.push(node);
          continue;
        }
        unprefixedIds.add(id);
        ctx.setProperty(node, 'id', prefix + id);
      }

      // Reserve existing slugs before assigning IDs to headings with no slug characters.
      let suffix = 0;
      for (const node of emptyHeadings) {
        let id;
        do {
          id = suffix === 0 ? 'heading' : 'heading-' + suffix;
          suffix++;
        } while (unprefixedIds.has(id));
        unprefixedIds.add(id);
        ctx.setProperty(node, 'id', prefix + id);
      }

      const localize = (id: string) => (unprefixedIds.has(id) ? prefix + id : id);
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
          // Unprefixed IDs take precedence over matching prefixed IDs in Markdown links.
          if (unprefixedIds.has(id)) {
            ctx.setProperty(node, 'href', '#' + prefix + fragment);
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
            ctx.setProperty(node, key, value.replace(/\S+/g, localize));
          else if (Array.isArray(value))
            ctx.setProperty(
              node,
              key,
              value.map((id) => (typeof id === 'string' ? localize(id) : id)),
            );
        }
      }
    },
  };
}
