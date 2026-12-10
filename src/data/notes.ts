import { getCollection, type CollectionEntry } from 'astro:content';
import { groupNotes, type GroupedNote } from './note-model.ts';

export type NoteEntry = CollectionEntry<'notes'>;
export type Note = GroupedNote<NoteEntry>;

export async function getNotes(): Promise<Note[]> {
  return groupNotes(await getCollection('notes'));
}

export { version, original, formatDate, readingMinutes } from './note-model.ts';
