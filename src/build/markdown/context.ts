import type { HastNode } from 'satteri';
import { isLocale } from '../../config/site.ts';

export function noteLocale(fileURL: URL | undefined) {
  const language = /\/src\/content\/(?:notes|projects)\/[^/]+\/([^/]+)\.md$/.exec(
    fileURL?.pathname ?? '',
  )?.[1];
  return isLocale(language) ? language : undefined;
}

export type Element = Extract<HastNode, { type: 'element' }>;

export function* markdownElements(node: Readonly<HastNode>): Generator<Readonly<Element>> {
  if (node.type === 'element') yield node;
  if ('children' in node) {
    for (const child of node.children) yield* markdownElements(child);
  }
}
