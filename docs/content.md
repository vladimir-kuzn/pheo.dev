# Writing notes

**English** · [Русский](content.ru.md)

Each directory under [src/content/notes](../src/content/notes) represents one article. Use lowercase ASCII letters and digits with single hyphens between words. The directory name becomes the public slug. Keep it stable after publication.

## Publish an original

Create `src/content/notes/cache-keys/en.md` with the following contents.

```markdown
---
title: Cache keys
description: Keep cached results separate for each language.
publishedAt: 2026-01-15
tags: [Caching]
---

## Include the language

Use a key such as `home:en` for the English home page.
```

Run `npm run verify:local` and then `npm run preview`. Check `/en/notes/cache-keys/`, both archives and the [feeds](routing.md#feeds). Until a Russian translation exists, the Russian archive links to the English article and marks its language. The article shows the unavailable language as plain text.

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

The [Markdown plugin](../src/build/note-markdown.ts) reserves explicit IDs and footnotes, derives unique heading slugs and prefixes article IDs with the locale. A heading without usable slug characters receives a unique fallback such as `heading`. Within the example article, `[Key format](#include-the-language)` resolves to `#en-include-the-language`. For links from another page, copy the final fragment from the built page. Check existing links before renaming or reordering headings, especially duplicate headings and [legacy targets](routing.md#compatibility-urls).

Reading time counts runs of letters and digits in text and inline code. It excludes fenced code, rounds up at 200 words per minute and displays at least one minute.

## Images

Store shared images in `public/assets/` and link from the site root. For example, `![White letter P on a dark square](/assets/favicon.svg)` describes the site icon. Reserve the social preview PNG for metadata. Write alternatives in the article language and explain what an informative image conveys in context.

For a purely decorative image use the explicit marker `![<!-- decorative -->](/assets/favicon.svg)`. The renderer emits an empty alternative. Bare empty Markdown labels fail lint. Missing or whitespace-only alternatives fail the build. Review the rendered dimensions, local paths and [image budgets](testing.md#performance-budgets).
