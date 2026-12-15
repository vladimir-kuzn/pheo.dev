# pheo.dev

**English** · [Русский](README.ru.md)

[![CI/CD](https://github.com/vladimir-kuzn/pheo.dev/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/vladimir-kuzn/pheo.dev/actions/workflows/ci.yml)

[pheo.dev](https://pheo.dev) is a portfolio and technical blog in English and Russian. Astro builds static pages from TypeScript, Markdown and CSS. The browser needs no client framework or third-party resources.

## Quick start

Use Node.js 26.15.0 ([.nvmrc](.nvmrc)) and npm 12.2.3 to match CI. Run these commands from the repository root. Everyday development needs only Node.js and npm.

```sh
npm ci
npm run dev
```

Open [English](http://localhost:4321/en/) or [Russian](http://localhost:4321/ru/) on the port printed by Astro. Stop the foreground server with Ctrl+C. For a background server, run `npm run dev -- stop` or `npm run preview -- stop` in the same checkout.

| Command | Purpose |
| --- | --- |
| `npm run build` | Generate the static site in `dist/` |
| `npm run preview` | Serve the last build locally |
| `npm run verify:local` | Check formatting, source lint, types, unit tests, build and generated HTML/XML |
| `npm run test:e2e` | Test behavior, accessibility and layout on the built site |
| `npm run verify` | Run the full suite including fixtures, visual comparisons and Lighthouse |

See [test setup](docs/testing.md) for Python, browsers and the Linux reference environment. If npm blocks an install script, follow the [dependency policy](docs/security.md#dependencies).

## Making changes

- Start with the [architecture](ARCHITECTURE.md). Edit [portfolio data](src/data/site.ts) and [interface translations](src/i18n) separately from articles.
- [Write a note or add a translation](docs/content.md). Preserve published URLs, heading IDs and [feed identifiers](docs/routing.md).
- Run `npm run verify:local`, inspect both languages and open a pull request against `main`. Pull requests run checks without publishing. After merge, GitHub Actions publishes the tested main build to GitHub Pages. See [deployment and rollback](docs/deployment.md).

## License and security

The [MIT License](LICENSE) covers original software and its documentation within the [license scope](CONTENT-LICENSE.md). Personal materials, articles, translations and branding are excluded. Third-party terms still apply. [Report vulnerabilities privately](SECURITY.md).
