# Routes and language selection

**English** · [Русский](routing.ru.md)

[Astro pages](../src/pages) generate complete documents for each published language. Use the [route helpers](../src/i18n/routes.ts) when adding links. The production origin is [pheo.dev](https://pheo.dev).

| Page | English | Russian |
| --- | --- | --- |
| Home | `/en/` | `/ru/` |
| Archive | `/en/notes/` | `/ru/notes/` |
| Article | `/en/notes/<slug>/` | `/ru/notes/<slug>/` |
| Project | `/en/projects/<slug>/` | `/ru/projects/<slug>/` |
| RSS | `/en/rss.xml` | `/ru/rss.xml` |

Each project requires both language versions. They link to each other using `hreflang`, with English as `x-default`. Both pages appear in the sitemap. RSS contains notes only. The project list lives at `/en/#work` or `/ru/#work`.

## Language selection

An explicit locale always wins. Reloading, navigating through history, changing browser languages or updating storage in another tab leaves the URL in control. Activating a [language link](../src/browser/language-links.ts) saves the selected locale in `localStorage`, even when it matches the browser language. Simply visiting a localized URL leaves the preference alone.

On a note or project page, the language switcher keeps the current heading fragment when JavaScript is enabled. Direct links such as `/en/projects/pheo-dev/#ci` and `/ru/projects/pheo-dev/#ci` work without scripts.

Only `/` [negotiates a language](../src/browser/redirect.ts), in this order.

1. Use `pheo.language` if it contains `en` or `ru`. Ignore unavailable storage and invalid values.
2. Use the first supported primary language in `navigator.languages`, falling back to `navigator.language` if the list is unavailable or empty. For example, `fr-FR, ru-RU` selects Russian.
3. Default to English.

With JavaScript disabled, the root uses a meta refresh to `/en/` and offers ordinary links to both languages. Localized pages and their language links work without scripts.

## Discovery

Content pages have trailing slashes and self-referencing canonical URLs. Reciprocal `hreflang` links cover only published equivalents. The `x-default` target is `/` for home pages, the English archive for archives and the English article when available, otherwise the sole published version.

The root page points its canonical link at the fallback destination. The root page and the bilingual 404 carry `noindex,follow`. The [sitemap](../src/pages/sitemap.xml.ts) lists only localized content pages. The 404, robots file, sitemap and shared assets are language-independent.

## Feeds

The [feed builder](../src/data/rss.ts) uses a separate self-link for each feed. Localized pages advertise their own language feed. Each localized feed declares its language and includes only published versions in that language, with the canonical article URL as both link and GUID.
