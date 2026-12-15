# pheo.dev

**English** · [Русский](README.ru.md)

[![CI/CD](https://github.com/vladimir-kuzn/pheo.dev/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/vladimir-kuzn/pheo.dev/actions/workflows/ci.yml)
[![Website](https://img.shields.io/website?url=https%3A%2F%2Fpheo.dev%2Fen%2F)](https://pheo.dev)
[![Astro](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fvladimir-kuzn%2Fpheo.dev%2Fmain%2Fpackage.json&query=%24.devDependencies.astro&label=Astro&logo=astro)](https://astro.build)
[![Node.js](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fvladimir-kuzn%2Fpheo.dev%2Fmain%2Fpackage.json&query=%24.engines.node&label=Node.js&logo=nodedotjs)](./package.json)
[![Code license](https://img.shields.io/github/license/vladimir-kuzn/pheo.dev)](./LICENSE)
[![Lighthouse performance](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fvladimir-kuzn%2Fpheo.dev%2Freadme-assets%2Flighthouse.json)](https://github.com/vladimir-kuzn/pheo.dev/actions/workflows/ci.yml)

[pheo.dev](https://pheo.dev) is a portfolio and technical blog in English and Russian. Astro builds static pages from TypeScript, Markdown and CSS. The browser needs no client framework or third-party resources.

<!-- markdownlint-disable MD033 -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/vladimir-kuzn/pheo.dev/readme-assets/preview-en-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/vladimir-kuzn/pheo.dev/readme-assets/preview-en-light.png">
  <img alt="English homepage preview" src="https://raw.githubusercontent.com/vladimir-kuzn/pheo.dev/readme-assets/preview-en-light.png">
</picture>

<!-- markdownlint-enable MD033 -->

Preview and Lighthouse performance badge reflect the last successfully published and verified build. The badge shows the lowest median performance score across the Lighthouse test matrix.

## Quick start

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/vladimir-kuzn/pheo.dev)

Open a Codespace in your browser, or clone the repository and choose **Dev Containers: Reopen in Container** in VS Code with Docker and the Dev Containers extension installed. The container installs Node.js, npm, Python and Playwright browsers automatically. Run `npm run dev -- --host 0.0.0.0` and open the forwarded port 4321. See [container testing](docs/testing.md#dev-container) for details. Codespaces requires a GitHub account and available usage quota.

### Native development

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
