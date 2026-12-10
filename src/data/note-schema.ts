import { z } from 'astro/zod';
import { parseDocument } from 'yaml';

export function isDateOnly(value: unknown): value is string {
  if (typeof value !== 'string' || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isUtcDateOnly(value: Date): boolean {
  return (
    Number.isFinite(value.getTime()) &&
    isDateOnly(value.toISOString().slice(0, 10)) &&
    value.toISOString().endsWith('T00:00:00.000Z')
  );
}

// Astro's YAML parser converts unquoted timestamps into Date instances before
// schema validation. Inspect the same YAML with the core schema (no timestamp
// coercion), so invalid calendar dates and time-bearing values cannot normalize
// silently. This is a narrow raw-date check, not a second content loader.
export function validateRawDates(source: string, path: string): void {
  const raw = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(source)?.[1];
  if (raw === undefined) throw new Error(path + ': expected YAML frontmatter');
  const document = parseDocument(raw, { schema: 'core', merge: true });
  if (document.errors.length || document.warnings.length) {
    const issue = document.errors[0] ?? document.warnings[0];
    throw new Error(path + ': invalid YAML frontmatter: ' + (issue?.message ?? 'unknown issue'));
  }
  const data: unknown = document.toJS();
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error(path + ': frontmatter must be a mapping');
  }
  if (!('publishedAt' in data) || !isDateOnly(data.publishedAt)) {
    throw new Error(path + ': publishedAt must be a real ISO calendar date (YYYY-MM-DD)');
  }
  if ('updatedAt' in data && data.updatedAt !== null && !isDateOnly(data.updatedAt)) {
    throw new Error(path + ': updatedAt must be null or a real ISO calendar date (YYYY-MM-DD)');
  }
}

const date = z
  .union([z.string(), z.date()])
  .refine((value) => (typeof value === 'string' ? isDateOnly(value) : isUtcDateOnly(value)), {
    message: 'Expected a real ISO calendar date (YYYY-MM-DD)',
  })
  .transform((value) => (typeof value === 'string' ? new Date(value + 'T00:00:00.000Z') : value));

const tags = z
  .array(
    z
      .string()
      .trim()
      .min(1)
      .transform((value) => value.normalize('NFC')),
  )
  .superRefine((values, context) => {
    const seen = new Set<string>();
    for (const [index, value] of values.entries()) {
      const key = value.toLowerCase();
      if (seen.has(key))
        context.addIssue({
          code: 'custom',
          path: [index],
          message: 'Duplicate normalized tag: ' + value,
        });
      seen.add(key);
    }
  });

export const noteSchema = z
  .object({
    title: z.string().trim().min(1),
    description: z.string().trim().min(1),
    publishedAt: date,
    updatedAt: date.nullable().default(null),
    tags: tags.default([]),
    draft: z.boolean().default(false),
    translated: z.boolean().default(false),
  })
  .strict()
  .refine((data) => !data.updatedAt || data.updatedAt >= data.publishedAt, {
    message: 'updatedAt must not precede publishedAt',
    path: ['updatedAt'],
  });
