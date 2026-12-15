# pheo.dev

[English](README.md) · **Русский**

[![CI/CD](https://github.com/vladimir-kuzn/pheo.dev/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/vladimir-kuzn/pheo.dev/actions/workflows/ci.yml)
[![Website](https://img.shields.io/website?url=https%3A%2F%2Fpheo.dev%2Fen%2F)](https://pheo.dev)
[![Astro](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fvladimir-kuzn%2Fpheo.dev%2Fmain%2Fpackage.json&query=%24.devDependencies.astro&label=Astro&logo=astro)](https://astro.build)
[![Node.js](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fvladimir-kuzn%2Fpheo.dev%2Fmain%2Fpackage.json&query=%24.engines.node&label=Node.js&logo=nodedotjs)](./package.json)
[![Code license](https://img.shields.io/github/license/vladimir-kuzn/pheo.dev)](./LICENSE)
[![Lighthouse performance](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fvladimir-kuzn%2Fpheo.dev%2Freadme-assets%2Flighthouse.json)](https://github.com/vladimir-kuzn/pheo.dev/actions/workflows/ci.yml)

[pheo.dev](https://pheo.dev) — портфолио и технический блог на английском и русском языках. Astro собирает статические страницы из TypeScript, Markdown и CSS. Сайт работает без клиентского фреймворка и сторонних ресурсов.

<!-- markdownlint-disable MD033 -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/vladimir-kuzn/pheo.dev/readme-assets/preview-ru-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/vladimir-kuzn/pheo.dev/readme-assets/preview-ru-light.png">
  <img alt="Предпросмотр главной страницы на русском языке" src="https://raw.githubusercontent.com/vladimir-kuzn/pheo.dev/readme-assets/preview-ru-light.png">
</picture>

<!-- markdownlint-enable MD033 -->

Превью и бейдж производительности Lighthouse соответствуют последней успешно опубликованной и проверенной сборке. Бейдж показывает минимальную медианную оценку производительности по всей матрице Lighthouse.

## Быстрый старт

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/vladimir-kuzn/pheo.dev)

Откройте Codespace в браузере или клонируйте репозиторий и выберите **Dev Containers: Reopen in Container** в VS Code с установленными Docker и расширением Dev Containers. Контейнер автоматически устанавливает Node.js, npm, Python и браузеры Playwright. Выполните `npm run dev -- --host 0.0.0.0` и откройте перенаправленный порт 4321. Подробнее в разделе [тестирования в контейнере](docs/testing.ru.md#dev-container). Для Codespaces нужны аккаунт GitHub и доступная квота использования.

### Разработка без контейнера

Используйте Node.js 26.15.0 ([.nvmrc](.nvmrc)) и npm 12.2.3, как в CI. Для повседневной разработки достаточно Node.js и npm. Выполните команды из корня репозитория.

```sh
npm ci
npm run dev
```

Откройте [английскую](http://localhost:4321/en/) или [русскую](http://localhost:4321/ru/) версию на порту, который указал Astro. Остановите сервер в терминале сочетанием Ctrl+C. Для фонового сервера выполните `npm run dev -- stop` или `npm run preview -- stop` в той же рабочей копии.

| Команда | Назначение |
| --- | --- |
| `npm run build` | Собрать статический сайт в `dist/` |
| `npm run preview` | Запустить локальный просмотр последней сборки |
| `npm run verify:local` | Проверить форматирование, исходники линтерами, типы, модульные тесты, сборку и готовые HTML/XML |
| `npm run test:e2e` | Проверить поведение, доступность и вёрстку собранного сайта |
| `npm run verify` | Запустить полный набор проверок, включая тестовые сборки, визуальные сравнения и Lighthouse |

Установка Python и браузеров, а также эталонное окружение Linux описаны в [руководстве по тестированию](docs/testing.ru.md). Если npm блокирует установочный скрипт, следуйте [правилам проверки зависимостей](docs/security.ru.md#зависимости).

## Как внести изменения

- Изучите [архитектуру](ARCHITECTURE.ru.md). [Данные портфолио](src/data/site.ts) и [переводы интерфейса](src/i18n) хранятся отдельно от статей.
- [Добавьте заметку или перевод](docs/content.ru.md). Сохраняйте опубликованные URL, ID заголовков и [идентификаторы записей RSS](docs/routing.ru.md).
- Выполните `npm run verify:local`, просмотрите обе языковые версии и откройте pull request в `main`. В PR проходят проверки без публикации. После слияния GitHub Actions публикует проверенную сборку из `main` на GitHub Pages. Подробнее о [публикации и откате](docs/deployment.ru.md).

## Лицензия и безопасность

[Лицензия MIT](LICENSE) распространяется на оригинальный программный код и его документацию в [указанных пределах](CONTENT-LICENSE.ru.md). Персональные материалы, статьи, переводы и брендинг исключены. Для сторонних материалов действуют их собственные условия. [Сообщайте об уязвимостях приватно](SECURITY.ru.md).
