import type { HastPluginDefinition, PluginFactoryContext } from 'satteri';
import { translate } from '../../i18n/index.ts';
import { markdownElements, noteLocale } from './context.ts';

export function noteScrollRegions({ fileURL }: PluginFactoryContext): HastPluginDefinition | null {
  const locale = noteLocale(fileURL);
  if (!locale) return null;
  const labels = translate(locale);
  return {
    name: 'note-scroll-regions',
    after(root, ctx) {
      let examples = 0;
      let tables = 0;
      for (const node of markdownElements(root)) {
        if (node.tagName === 'table') {
          ctx.wrapNode(node, {
            type: 'element',
            tagName: 'div',
            properties: {
              className: ['table-scroll'],
              role: 'group',
              ariaLabel: labels.table + ' ' + ++tables,
              tabIndex: 0,
            },
            children: [],
          });
        } else if (node.tagName === 'pre') {
          if (node.properties?.tabindex === undefined && node.properties?.tabIndex === undefined)
            ctx.setProperty(node, 'tabIndex', 0);
          if (!node.properties?.role) ctx.setProperty(node, 'role', 'group');
          examples++;
          if (!node.properties?.ariaLabel && !node.properties?.ariaLabelledBy)
            ctx.setProperty(node, 'ariaLabel', labels.codeExample + ' ' + examples);
        }
      }
    },
  };
}
