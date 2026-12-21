---
title: How this site works
intro: I use pheo.dev to share my projects and write about the decisions behind them. When I transferred the domain to a new registrar in December 2026, one line of YAML put the story from my blog into my portfolio.
---

## A permanent address for each translation {#localization}

I published [the story of the transfer][transfer] in [Russian](/ru/notes/moving-from-reg-ru-to-porkbun/) and English. Only two letters in the path change between versions. If I share the link starting with `/en/`, the reader gets **the *English* version** even if their browser is set to Russian.

The site only needs to pick a language when someone visits <https://pheo.dev/>. It checks for a saved preference first, then works through the browser’s list of languages. A reader who lists French followed by Russian gets the Russian home page. If there’s no match, the site defaults to English.

### Without JavaScript {#navigation-without-js}

An HTML redirect takes visitors from the root to the English home page. The language switcher and the table of contents both use ordinary links. [Scrolling a wide table](#tables-without-js) takes a little more work.

## From Markdown to HTML {#markdown}

Astro finds two files matching \*.md in this project’s directory. After the build, each translation has its own directory with a complete HTML document.

```text
src/content/projects/pheo-dev/
├── ru.md
└── en.md

dist/
├── ru/projects/pheo-dev/index.html
└── en/projects/pheo-dev/index.html
```

### How a note gets into the portfolio {#note-integration}

I wrote up [the renewal costs][transfer] in two languages, but I only had to enter their shared directory name once in the [list of related notes][relations]. The same file connects this project to [the Markdown walkthrough](/en/notes/markdown-playground/).

<!-- markdownlint-disable MD033 -->
<details id="relations">
<summary>See the entry for pheo.dev in relations.yaml</summary>

```yaml
pheo-dev:
  - moving-from-reg-ru-to-porkbun
  - markdown-playground
```

</details>
<!-- markdownlint-enable MD033 -->

Astro uses [that entry](#relations) to link the pages in both directions.

1. Related notes appear below the project description, newest first.
   - If the note is available in the language of the page, the link opens that version.
   - If the translation is still in progress, the link opens the original and indicates its language.
2. Each note ends with the same project card you’ll find on the [home page](/en/#work).

### Finding the right browser tab {#page-title}

![White letter P on a dark square with rounded corners](/assets/favicon.svg "pheo.dev favicon")

The icon helps me spot the site among open tabs. The title tells me which tab I want. This one starts with “pheo.dev”, while a note puts its headline first.

<!-- markdownlint-disable MD033 -->
<details>
<summary>Where does the grain in the background come from?</summary>

A single 128 × 128 pixel tile repeats over the gradients. An SVG filter called `feTurbulence` generates the noise. Here’s one tile on its own.

![<!-- decorative -->](/assets/grain.svg)

</details>
<!-- markdownlint-enable MD033 -->

---

## Checks before publishing {#ci}

Running `npm run verify` builds the site and checks the links in the resulting HTML. Whether a reader can reach the last column of a table on a phone is a separate question. For that I use Playwright to open the page in Chromium, Firefox and WebKit.

### Tables on narrow screens {#responsive-tables}

I run Lighthouse against this page using two profiles.[^limits] LCP measures how long it takes to render the largest image or text block in the viewport. TBT measures the total time long tasks block the main thread.

| Profile | CPU slowdown | Maximum LCP | Maximum TBT |
| :--- | :---: | ---: | ---: |
| Desktop | 1× | 1,500 ms | 50 ms |
| Mobile | 4× | 2,500 ms | 100 ms |

If either metric exceeds its limit, the check fails.[^limits]

#### Horizontal scrolling {#horizontal-scroll}

If the table is wider than the screen, swipe across it. The paragraphs above and below stay in place. Long lines of code scroll the same way.

##### Keyboard controls {#keyboard-controls}

Press `Tab` to focus the table, then use the arrow keys to scroll. When every column fits, that extra stop just gets in the way.

###### After rotating the phone {#screen-rotation}

All the columns might fit in landscape. When the dimensions change, a `ResizeObserver` runs this check again for each scrollable region. Here’s the condition from the [site script](https://github.com/vladimir-kuzn/pheo.dev/blob/main/src/browser/note-scroll.ts).

```ts
if (region.scrollWidth > region.clientWidth) region.tabIndex = 0;
else region.removeAttribute('tabindex');
```

### Without JavaScript {#tables-without-js}

Table wrappers and code blocks ship with `tabindex="0"` in the HTML. Without the script, `Tab` stops even where everything fits. The last column is still within reach of a keyboard user.

## What changed during the domain transfer {#domain-transfer}

In March 2026 I paid RUB 4,586 to renew the domain. In December Reg.ru quoted RUB 5,504 for the next renewal. I chose to transfer the domain instead.

**Registrar for pheo.dev** — ~~Reg.ru~~ Porkbun.

> [Why I Transferred pheo.dev from Reg.ru to Porkbun][transfer]\
> 15 December 2026
>
> > The website and email continued to work. No changes to records in the Cloudflare DNS zone, hosting configuration or email provider settings were necessary.

Of the three DNS tasks on this list, the transfer only required the first two.

- [x] Check that the domain still used the same nameservers.
- [x] Configure DNSSEC at the new registrar.
- [ ] Move the DNS zone to the new registrar.

I left the zone at Cloudflare. Keeping the same nameservers meant I could reuse the existing records for both GitHub Pages and mail delivery.

[transfer]: /en/notes/moving-from-reg-ru-to-porkbun/ "Why I Transferred pheo.dev from Reg.ru to Porkbun"
[relations]: https://github.com/vladimir-kuzn/pheo.dev/blob/main/src/content/relations.yaml

[^limits]: Each metric is the median of three runs per profile. The [performance checks](https://github.com/vladimir-kuzn/pheo.dev/blob/main/tests/integration/performance-budget.mjs) define the full set of limits.
