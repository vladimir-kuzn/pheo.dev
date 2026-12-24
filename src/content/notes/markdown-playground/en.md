---
title: How Markdown becomes a page
description: From the opening line to the footnotes, explore a generated table of contents, highlighted code and a table you can scroll with the keyboard.
publishedAt: 1900-01-01
updatedAt: 2026-12-21
translated: true
tags: [Markdown, HTML, Astro]
---

This note has two dates. January 1, 1900 keeps it at the very end of the [archive](/en/notes/). The update date tells you when I last changed the examples.

Try jumping to the [second example](#structure-example), switching themes or opening this page on your phone. The same converter renders these examples and every other note on the site.

## Text and typography {#typography}

I typed `**important**`, `*quietly*` and `~~yesterday~~`. The page reads **important**, *quietly* and ~~yesterday~~ today. You can **mix bold with *italics*** or escape the asterisks \*like this\*.

### Example {#text-example}

Compare `"Hello" --- she said...` with "Hello" --- she said... Inside code, the quotes, hyphens and dots stay exactly as typed.[^code]

> How many lines are in this paragraph?\
> Two. A backslash at the end of the first line inserts a line break.
>
> > A second `>` nests one quotation inside another.

---

## Page structure {#page-structure}

The page title comes from the `title` field. Once the body has at least four headings, the table of contents lists levels two and three.

### Example {#structure-example}

Both subsections are called “Example”. The [first one](#text-example) has the anchor `#text-example`. This one uses `#structure-example`.

#### Level 4 {#level-4}

This is where the outline continues beyond the table of contents.

##### Level 5 {#level-5}

Each step down adds one more hash sign in the source.

###### Level 6 {#level-6}

This is the last level. [Return to the start of the section](#page-structure).

## Lists and links {#lists-and-links}

1. Open the [Markdown specification][spec].
2. Find the section on lists.
   - You can nest bullets inside a numbered list.
   - You can reuse the [same reference][spec] in several places.

A task list stores its check marks in the source file.

- [x] Write the Russian original.
- [x] Prepare the English translation.
- [ ] Pick the next example.

Markdown also turns an address in angle brackets, such as `<https://spec.commonmark.org/>`, into a link.

[spec]: https://spec.commonmark.org/ "CommonMark"

## Tables and code {#tables-and-code}

On a narrow screen, press `Tab` to focus the table and use the arrow keys to scroll. Try the same thing with the long line of code below.

| Extension | Contents | Media type | Size in bytes |
| :--- | :---: | :--- | ---: |
| `.md` | Source | `text/markdown` | 128 |
| `.html` | Page | `text/html` | 1,024 |
| `.svg` | Illustration | `image/svg+xml` | 256 |

Reading time rounds up to the next minute. Inline code such as `Math.ceil` counts towards the total. Fenced blocks are excluded.[^code]

```js
// 200 words per minute
const readingMinutes = (words) => Math.max(1, Math.ceil(words / 200));
console.log(readingMinutes(201));
```

Here is the plain text output.

```text
2
```

## Images and HTML {#images-and-html}

The site icon lives at `/assets/favicon.svg`. The converter gets the dimensions from the SVG and the description for screen readers from the square brackets.

![A white letter P on a dark square](/assets/favicon.svg "Site icon for pheo.dev")

<!-- markdownlint-disable MD033 -->
<details id="source">
<summary>Show the Markdown for the icon</summary>

```markdown
![A white letter P on a dark square](/assets/favicon.svg "Site icon for pheo.dev")
```

</details>
<!-- markdownlint-enable MD033 -->

The [disclosure above](#source) has its own address. The icon below is purely decorative, so its `alt` attribute is empty.

![<!-- decorative -->](/assets/favicon.svg)

[^code]: Wrap inline code in single backticks. Use three for a block and put the language name after the opening backticks.
