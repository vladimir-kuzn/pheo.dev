import { parse } from 'parse5';

export function nodes(node) {
  return [node, ...(node.childNodes ?? []).flatMap(nodes)];
}

export function text(node) {
  return node.nodeName === '#text' ? node.value : (node.childNodes ?? []).map(text).join('');
}

export const attrs = (node) =>
  Object.fromEntries((node.attrs ?? []).map(({ name, value }) => [name, value]));

export const classHas = (node, name) => (attrs(node).class ?? '').split(/\s+/).includes(name);

export function elements(source) {
  return nodes(parse(source, { scriptingEnabled: false })).filter((node) => node.tagName);
}
