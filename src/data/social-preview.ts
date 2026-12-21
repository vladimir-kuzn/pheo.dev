import { socialPreview, type Locale } from '../config/site.ts';
import type { PageMeta } from './seo.ts';
import { site } from './site.ts';

type PreviewSource = { kind: 'article'; headline: string } | { kind: 'project'; name: string };

const labels = {
  en: { article: 'Note', project: 'Project' },
  ru: { article: 'Заметка', project: 'Проект' },
} satisfies Record<Locale, Record<PreviewSource['kind'], string>>;

export function previewContent(locale: Locale, source: PreviewSource) {
  return {
    title: source.kind === 'project' ? source.name : source.headline,
    label: labels[locale][source.kind],
  };
}

export function pagePreview(locale: Locale, canonicalPath: string, meta: PageMeta) {
  if (meta.kind !== 'project' && meta.kind !== 'article') return undefined;
  const { title, label } = previewContent(locale, meta);
  return {
    path: canonicalPath + socialPreview.filename,
    alt: `${label}: ${title} — ${site.name}`,
  };
}
