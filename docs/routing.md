# Routes and language selection

**English** · [Русский](routing.ru.md)

[Astro pages](../src/pages) generate complete documents for each published language. Use the [route helpers](../src/i18n/routes.ts) when adding links. The production origin is [pheo.dev](https://pheo.dev).

| Page | English | Russian |
| --- | --- | --- |
| Home | `/en/` | `/ru/` |
| Archive | `/en/notes/` | `/ru/notes/` |
| Article | `/en/notes/<slug>/` | `/ru/notes/<slug>/` |
| RSS | `/en/rss.xml` | `/ru/rss.xml` |

## Language selection

An explicit locale always wins. Reloading, navigating through history, changing browser languages or updating storage in another tab leaves the URL in control. Activating a [language link](../src/browser/language-links.ts) saves the selected locale in `localStorage`, even when it matches the browser language. Simply visiting a localized URL leaves the preference alone.

Only `/` [negotiates a language](../src/browser/redirect.ts), in this order.

1. Use `pheo.language` if it contains `en` or `ru`. Ignore unavailable storage and invalid values.
2. Use the first supported primary language in `navigator.languages`, falling back to `navigator.language` if the list is unavailable or empty. For example, `fr-FR, ru-RU` selects Russian.
3. Default to English.

With JavaScript disabled, the root uses a meta refresh to `/en/` and offers ordinary links to both languages. Localized pages and their language links work without scripts.

## Compatibility URLs

GitHub Pages serves HTML redirect documents at the root and old paths. These are client-side redirects, so callers should expect an HTML response rather than an HTTP 301.

- `/notes/` points to the English archive.
- `/notes/<slug>/` points to English if published, otherwise Russian. If both exist, an exact match against a decoded Russian heading ID selects Russian. Unknown or malformed fragments leave the default target in place.
- The script calls `location.replace` with a build-generated local target and appends the original query string and fragment. For example, `/notes/laravel-queues/?from=feed#ru-1-задачи-jobs` opens the Russian article at that heading. Browser input cannot supply a destination origin.
- Without JavaScript the fallback refresh and links use fixed destinations. Query and fragment preservation and Russian fragment selection are not guaranteed.

## Discovery

Content pages have trailing slashes and self-referencing canonical URLs. Reciprocal `hreflang` links cover only published equivalents. The `x-default` target is `/` for home pages, the English archive for archives and the English article when available, otherwise the sole published version.

Redirect documents point their canonical link at the fallback destination. They and the bilingual 404 carry `noindex,follow`. The [sitemap](../src/pages/sitemap.xml.ts) lists only localized content pages. The 404, robots file, sitemap and shared assets are language-independent.

## Feeds

The [feed builder](../src/data/rss.ts) uses a separate self-link for each feed. Localized pages advertise their own language feed. Each localized feed declares its language and includes only published versions in that language, with the canonical article URL as both link and GUID.

Keep `/rss.xml` for existing subscribers. It publishes each original once and links to its localized page. Its GUID remains `https://pheo.dev/notes/<slug>/` even when a translation is added. Changing a slug or GUID can turn an edit into a new item for readers.
