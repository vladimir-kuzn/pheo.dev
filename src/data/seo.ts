import { DEFAULT_LOCALE, locales, openGraphLocales, type Locale } from '../config/site.ts';
import { homeUrl, type LanguageLinks } from '../i18n/routes.ts';
import { absoluteUrl } from '../utils/url.ts';

export interface PageText {
  title: string;
  description: string;
}

export type PageMeta = PageText &
  (
    | { kind: 'home' | 'archive' }
    | { kind: 'project'; name: string }
    | {
        kind: 'article';
        headline: string;
        publishedAt: Date;
        updatedAt: Date | null;
        tags: readonly string[];
      }
  );

export interface PublicPerson {
  name: string;
  role: string;
  github: string;
}

export function buildSeo(
  origin: URL | undefined,
  locale: Locale,
  path: string,
  links: LanguageLinks,
  meta: PageMeta,
  person: PublicPerson,
) {
  const absolute = (value: string) => absoluteUrl(origin, value);
  const canonical = absolute(path);
  if (links[locale] !== path) throw new Error('Canonical must match its locale alternate');
  const alternates = locales.flatMap((language) => {
    const href = links[language];
    return href ? [{ language, href: absolute(href) }] : [];
  });
  const defaultPath = meta.kind === 'home' ? '/' : (links[DEFAULT_LOCALE] ?? path);
  const websiteId = absolute('/') + '#website';
  const author = {
    '@type': 'Person',
    '@id': absolute('/') + '#person',
    name: person.name,
    url: absolute(homeUrl(locale)),
    sameAs: [person.github],
  };
  const common = { '@id': canonical + '#page', url: canonical, inLanguage: locale };
  const dates =
    meta.kind === 'article'
      ? {
          published: meta.publishedAt.toISOString().slice(0, 10),
          modified: meta.updatedAt?.toISOString().slice(0, 10),
        }
      : undefined;
  let graph: Record<string, unknown>[];
  if (meta.kind === 'home') {
    graph = [
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: absolute('/'),
        name: new URL(canonical).hostname,
        inLanguage: locales,
      },
      {
        '@type': 'ProfilePage',
        ...common,
        name: meta.title,
        description: meta.description,
        isPartOf: { '@id': websiteId },
        mainEntity: { ...author, jobTitle: person.role },
      },
    ];
  } else if (meta.kind === 'article' && dates) {
    graph = [
      {
        '@type': 'BlogPosting',
        ...common,
        headline: meta.headline,
        description: meta.description,
        mainEntityOfPage: canonical,
        author,
        datePublished: dates.published,
        ...(dates.modified ? { dateModified: dates.modified } : {}),
        keywords: meta.tags,
      },
    ];
  } else {
    graph = [];
  }
  return {
    canonical,
    alternates,
    xDefault: absolute(defaultPath),
    ogType: meta.kind === 'article' ? 'article' : 'website',
    ogLocale: openGraphLocales[locale],
    ogAlternates: alternates
      .filter(({ language }) => language !== locale)
      .map(({ language }) => openGraphLocales[language]),
    dates,
    structuredData: graph.length ? { '@context': 'https://schema.org', '@graph': graph } : null,
  };
}
