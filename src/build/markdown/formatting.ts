import type { HastPluginDefinition, PluginFactoryContext } from 'satteri';
import { translate } from '../../i18n/index.ts';
import { markdownElements, noteLocale } from './context.ts';

export function noteFormatting({ fileURL }: PluginFactoryContext): HastPluginDefinition | null {
  const locale = noteLocale(fileURL);
  if (!locale) return null;
  const labels = translate(locale);
  return {
    name: 'note-formatting',
    before(root, ctx) {
      for (const node of markdownElements(root)) {
        const props = node.properties ?? {};
        if (node.tagName === 'th' || node.tagName === 'td') {
          // GFM emits inline styles. Only move known alignments into the stylesheet.
          const alignment =
            typeof props.style === 'string' &&
            /^text-align: (left|center|right)$/.exec(props.style);
          if (alignment) {
            ctx.setProperty(node, 'style', null);
            ctx.setProperty(node, 'dataAlign', alignment[1]);
          }
        } else if (
          node.tagName === 'input' &&
          props.type === 'checkbox' &&
          props.disabled &&
          !props.ariaLabel &&
          !props.ariaLabelledBy
        ) {
          const parent = ctx.parent(node);
          if (parent.type === 'element' && ['li', 'p'].includes(parent.tagName)) {
            const label = ctx.textContent(parent).trim();
            if (label) ctx.setProperty(node, 'ariaLabel', label);
          }
        } else if (
          node.tagName === 'h2' &&
          props.id === 'footnote-label' &&
          ctx.textContent(node) === 'Footnotes'
        ) {
          ctx.setField(node, 'children', [{ type: 'text', value: labels.footnotes }]);
        } else if (props.dataFootnoteBackref !== undefined && typeof props.ariaLabel === 'string') {
          ctx.setProperty(
            node,
            'ariaLabel',
            props.ariaLabel.replace(/^Back to reference /, labels.backToReference + ' '),
          );
        }
      }
    },
  };
}
