import { defineConfig } from 'astro/config';

// Give each translation independent heading IDs, including repeated headings.
function noteHeadingIds() {
  return (tree, file) => {
    const path = String(file.path ?? '').replaceAll('\\\\', '/');
    const locale = /\/(ru|en)\.md$/.exec(path)?.[1];
    if (!locale) return;
    let n = 0;
    function visit(node) {
      if (node.type === 'element' && /^h[1-6]$/.test(node.tagName)) {
        node.properties ??= {};
        node.properties.id = locale + '-section-' + (++n);
      }
      for (const child of node.children ?? []) visit(child);
    }
    visit(tree);
  };
}

export default defineConfig({
  site: 'https://pheo.dev',
  markdown: { rehypePlugins: [noteHeadingIds] },
  output: 'static',
  trailingSlash: 'always',
  // Keep pages portable under either / or a project subdirectory.
  build: { format: 'directory', inlineStylesheets: 'always' },
  devToolbar: { enabled: false },
});
