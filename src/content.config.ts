import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const date = z.coerce.date();
const notes = defineCollection({
  loader: glob({
    base: './src/content/notes',
    pattern: '**/{ru,en}.md',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: z
    .object({
      title: z.string().trim().min(1),
      description: z.string().trim().min(1),
      publishedAt: date,
      updatedAt: date.nullable().default(null),
      tags: z.array(z.string().trim().min(1)).default([]),
      draft: z.boolean().default(false),
      translated: z.boolean().default(false),
    })
    .refine((data) => !data.updatedAt || data.updatedAt >= data.publishedAt, {
      message: 'updatedAt must not precede publishedAt',
      path: ['updatedAt'],
    }),
});
export const collections = { notes };
