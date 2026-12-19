import { projectSchema } from './data/project-model';
import { readFileSync } from 'node:fs';
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { parseNoteId } from './data/note-model';
import { noteSchema, validateRawDates } from './data/note-schema';

const notes = defineCollection({
  loader: glob({
    base: './src/content/notes',
    pattern: '**/*.md',
    // Measure public images from disk when rendering, even if the Markdown is unchanged.
    deferRender: true,
    generateId: ({ entry, base }) => {
      const id = entry.replace(/\.md$/, '');
      parseNoteId(id);
      // generateId is synchronous and receives parsed data, after YAML date coercion.
      validateRawDates(readFileSync(new URL(entry, base), 'utf8'), entry);
      return id;
    },
  }),
  schema: noteSchema,
});
const projects = defineCollection({
  schema: projectSchema,
  loader: glob({
    base: './src/content/projects',
    pattern: '**/*.md',
    deferRender: true,
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
});
export const collections = { notes, projects };
