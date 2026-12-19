import { z } from 'astro/zod';
import { parseDocument } from 'yaml';
import { isNoteSlug, parseNoteId, groupNotes, type NoteEntryLike } from './note-model.ts';

const slug = z.string().refine(isNoteSlug, 'Expected a kebab-case slug');
const schema = z.record(slug, z.array(slug));

export function parseRelations(source: string) {
  const document = parseDocument(source);
  const issue = document.errors[0] ?? document.warnings[0];
  if (issue) throw new Error('relations.yaml: ' + issue.message);
  const result = schema.safeParse(document.toJS());
  if (!result.success) throw new Error('relations.yaml: ' + result.error.message);
  return result.data;
}

export function linkNotes<T extends NoteEntryLike>(
  entries: readonly T[],
  projects: readonly { slug: string }[],
  relations: ReturnType<typeof parseRelations>,
) {
  // Validate against every source, then expose only published versions.
  const knownProjects = new Set(projects.map((project) => project.slug));
  const knownNotes = new Set(entries.map((entry) => parseNoteId(entry.id).slug));
  const byNote = new Map<string, Set<string>>();
  for (const [project, notes] of Object.entries(relations)) {
    if (!knownProjects.has(project)) throw new Error('relations.yaml: unknown project ' + project);
    for (const note of notes) {
      if (!knownNotes.has(note))
        throw new Error('relations.yaml: unknown note ' + note + ' for ' + project);
      const links = byNote.get(note) ?? new Set<string>();
      if (links.has(project))
        throw new Error('relations.yaml: duplicate link ' + project + ' → ' + note);
      links.add(project);
      byNote.set(note, links);
    }
  }
  return groupNotes(entries).map((note) => ({
    ...note,
    projectSlugs: [...(byNote.get(note.slug) ?? [])],
  }));
}
