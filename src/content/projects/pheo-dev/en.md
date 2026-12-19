---
title: How this site works
---

## A permanent address for each translation

Each page has a stable URL beginning with `/ru/` or `/en/`. Browser language preferences apply at the site root. When you share a link to a specific translation, the recipient sees the same language you chose.

## From Markdown to HTML

At build time, Astro groups translations, estimates reading time and builds a table of contents from headings. Code blocks and wide tables have horizontal scroll regions. After the page loads, a script measures these regions and keeps only those that actually scroll in the Tab order.

## Checks before publishing

Build checks cover links, metadata, RSS and the size of HTML, CSS and JavaScript. Playwright tests the site in Chromium, Firefox and WebKit. GitHub Actions publishes the resulting files to GitHub Pages.
