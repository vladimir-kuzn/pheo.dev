import { getCollection, type CollectionEntry } from 'astro:content';
import source from '../content/relations.yaml?raw';
import { projects } from './site.ts';
import { linkNotes, parseRelations } from './relations.ts';

const relations = parseRelations(source);

export type NoteEntry = CollectionEntry<'notes'>;
export type Note = ReturnType<typeof linkNotes<NoteEntry>>[number];

export async function getNotes(): Promise<Note[]> {
  return linkNotes(await getCollection('notes'), projects, relations);
}

export { version, formatDate } from './note-model.ts';
