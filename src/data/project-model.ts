import { z } from 'astro/zod';
import { locales } from '../config/site.ts';
import { isNoteSlug } from './note-model.ts';

export const projectSchema = z
  .object({
    title: z.string().trim().min(1),
    intro: z.string().trim().min(1).optional(),
  })
  .strict();

// Match every configured project to exactly one Markdown file per language.
export function projectVersions<T extends { id: string }>(
  projects: readonly { slug: string }[],
  entries: readonly T[],
) {
  const expected = new Set<string>();
  for (const { slug } of projects) {
    if (!isNoteSlug(slug)) throw new Error('Invalid project slug: ' + slug);
    for (const locale of locales) {
      const id = slug + '/' + locale;
      if (expected.has(id)) throw new Error('Duplicate project slug: ' + slug);
      expected.add(id);
    }
  }
  const versions = new Map<string, T>();
  for (const entry of entries) {
    if (!expected.delete(entry.id)) throw new Error('Unexpected project file: ' + entry.id + '.md');
    versions.set(entry.id, entry);
  }
  if (expected.size) throw new Error('Missing project translations: ' + [...expected].join(', '));
  return versions;
}
