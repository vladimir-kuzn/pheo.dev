import en from './en.json' with { type: 'json' };
import ru from './ru.json' with { type: 'json' };

import type { Locale } from '../config/site.ts';
export { locales, type Locale } from '../config/site.ts';
export type Messages = typeof en;
export type MessageKey = keyof Messages;

const parity: Record<keyof typeof ru, string> = en;
void parity;

export const messages: Record<Locale, Messages> = { en, ru };
export const translate = (locale: Locale): Messages => messages[locale];
