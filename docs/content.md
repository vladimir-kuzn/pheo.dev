# Writing content

**English** · [Русский](content.ru.md)

Each directory under [src/content/notes](../src/content/notes) represents one article. Use lowercase ASCII letters and digits with single hyphens between words. The directory name becomes the public slug. Keep it stable after publication.

## Markdown playground

Compare the [source](../src/content/notes/markdown-playground/en.md) with `/en/notes/markdown-playground/`. The date 1900-01-01 keeps the note at the end of the archive. Change `updatedAt` when revising examples. Both versions are published and used in browser tests and Lighthouse.

The note covers typography, nested lists and quotations, tasks, repeated headings, links, footnotes, tables, syntax highlighting, images and HTML. Use `:---`, `:---:` and `---:` to align columns. The converter moves alignment to `data-align` attributes to avoid inline styles. When extending the converter, add an example in both languages and an assertion to the [article tests](../tests/e2e/site.spec.ts). Keep invalid inputs and drafts in isolated builds.

## Publish an original

Create `src/content/notes/cache-keys/en.md` with the following contents.

```markdown
---
title: Cache keys
description: Keep cached results separate for each language.
publishedAt: 2026-01-15
tags: [Caching]
---

## Include the language {#cache-key}

Use a key such as `home:en` for the English home page.
```

Run `npm run verify` and then `npm run preview`. Check `/en/notes/cache-keys/`, both archives and the [feeds](routing.md#feeds). Until a Russian translation exists, the Russian archive links to the English article and marks its language. The article shows the unavailable language as plain text.

## Add a translation

Place `ru.md` beside `en.md`, translate the title, description and body, keep the same `publishedAt` and set `translated: true` in the translation. A Russian original works the same way with the languages reversed. Verify both language links and the localized feeds.

The [collection schema](../src/data/note-schema.ts) rejects unknown keys. Use YAML booleans for flags.

| Field | Rule |
| --- | --- |
| `title`, `description` | Required strings with text after trimming |
| `publishedAt` | Required calendar date in `YYYY-MM-DD` format, shared by every version including drafts |
| `updatedAt` | Omit, use `null`, or supply a calendar date on or after publication |
| `tags` | Optional list, empty by default. Each tag must be nonempty and unique after trimming, Unicode NFC normalization and lowercasing |
| `draft` | Defaults to `false`. Set to `true` to exclude this version from public pages, sitemap and feeds |
| `translated` | Defaults to `false`. Each published group needs exactly one published original |

Dates have no time component. A future date does not schedule publication. Use a draft until the article is ready. Draft-only groups are hidden, but a published translation with a draft original fails the build. Lists sort by publication date, newest first, then by slug.

## Headings and links

The template supplies H1. Start with H2, use descriptive text and avoid skipped levels. Four or more headings produce a contents list of H2 and H3 entries in document order.

Give each heading a short English ID after the title, such as `## Checks before publishing {#ci}`. Start with a lowercase ASCII letter and use lowercase letters, digits and single hyphens. Omit language prefixes. Use the same ID in both translations, even if the headings appear in a different order. Keep the ID when renaming or moving a section.

Link directly to the ID, for example `[Key format](#cache-key)` or `/ru/projects/pheo-dev/#ci`. The [Markdown plugin](../src/build/markdown/anchors.ts) removes the marker from the displayed title and rejects missing, invalid or duplicate IDs. HTML targets and footnotes share the same ID space. The integration test compares the set of heading IDs across published translations.

Reading time counts runs of letters and digits in text and inline code. It excludes fenced code, rounds up at 200 words per minute and displays at least one minute.

## Images

Store shared images in `public/assets/` and link from the site root. For example, `![White letter P on a dark square](/assets/favicon.svg)` describes the site icon. Reserve the social preview PNG for metadata. Write alternatives in the article language and explain what an informative image conveys in context.

For a purely decorative image use the explicit marker `![<!-- decorative -->](/assets/favicon.svg)`. The renderer emits an empty alternative. Bare empty Markdown labels fail lint. Missing or whitespace-only alternatives fail the build. Review the rendered dimensions, local paths and [image budgets](testing.md#performance-budgets).

## Projects

Use [pheo.dev](../src/content/projects/pheo-dev) as a working example. Add an entry to the `projects` array in [site.ts](../src/data/site.ts).

```ts
{
  name: 'Example',
  slug: 'example',
  featured: true,
  mark: 'E',
  theme: 'ever',
  description: 'example',
  stack: ['PHP', 'Laravel'],
  link: { url: 'https://example.org/', label: 'website' },
}
```

- `name` supplies the heading. A unique `slug` sets the directory and permanent URL. Use the same naming rules as notes.
- `featured: true` places a card in selected projects and `false` in other projects. Array order determines order within each group. Empty groups are hidden.
- `mark` and `theme` set the badge letter and color. Choose a theme from the `Project` type. List technologies in `stack`.
- Add `example` to the `Project.description` union and use it as a short description key in both [dictionaries](../src/i18n). The card and metadata use that description.
- Optional `link` supplies an external URL and a label of `website`, `source` or `modrinth`. The card always opens the internal page.

Create `src/content/projects/example/en.md` and `ru.md`. Write each file in its own language.

```markdown
---
title: Inventory service
intro: A service for tracking equipment.
---

## My role {#my-role}

I developed the equipment tracking API.
```

Required `title` follows the project name in the browser title. Optional `intro` replaces the card description in the opening paragraph. Other fields, including `draft`, are rejected. The template renders the project name as H1. Start sections at H2.

Projects follow the same [heading and link rules](#headings-and-links) as notes. With four or more headings, a table of contents lists H2 and H3 sections above the introduction. The [pheo.dev page](../src/content/projects/pheo-dev/en.md) uses examples from the project itself. Keep the code, performance limits and related notes in both languages in sync with their sources.

### Linking projects and notes

In [relations.yaml](../src/content/relations.yaml), map project slugs to note directory names without language codes. Each entry links both ways for all translations. After adding `example`, you can link the same note to two projects.

```yaml
freshcraft:
  - laravel-queues
example:
  - laravel-queues
```

Omit projects without links. Use `{}` for an empty mapping. The build rejects duplicates and unknown identifiers. Projects list notes newest first and link to the original when a translation is missing. You can link drafts in advance. Links appear after publication.

Remove a link by deleting the YAML entry. To remove a note or project, remove all references to its slug and its translation directory. For a project, also remove the array entry and description key from the type and both dictionaries. Check inbound links to published URLs and run `npm run verify`.
