import type { APIRoute } from 'astro';
import backgroundUrl from '../../../../build/social-preview-background.png?inline';
import { loadPreviewArtwork, renderSocialPreview } from '../../../../build/social-preview.ts';
import { locales, socialPreview } from '../../../../config/site.ts';
import { getNotes } from '../../../../data/notes.ts';
import { projects } from '../../../../data/site.ts';
import { previewContent } from '../../../../data/social-preview.ts';

export async function getStaticPaths() {
  const notes = await getNotes();
  return locales.flatMap((locale) => [
    ...notes.flatMap((note) => {
      const entry = note.versions[locale];
      if (!entry) return [];
      return [
        {
          params: { locale, section: 'notes', slug: note.slug },
          props: previewContent(locale, { kind: 'article', headline: entry.data.title }),
        },
      ];
    }),
    ...projects.map((project) => ({
      params: { locale, section: 'projects', slug: project.slug },
      props: previewContent(locale, { kind: 'project', name: project.name }),
    })),
  ]);
}

let artwork: ReturnType<typeof loadPreviewArtwork> | undefined;

export const GET: APIRoute<ReturnType<typeof previewContent>> = async ({
  props: { title, label },
}) => {
  const background = await (artwork ??= loadPreviewArtwork(backgroundUrl));
  const png = await renderSocialPreview(background, title, label).encode('png', {
    compressionLevel: 6,
  });
  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': socialPreview.type },
  });
};
