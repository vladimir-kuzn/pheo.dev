import en from './en.json';
import ru from './ru.json';

export const locales = ['en', 'ru'] as const;
export type Locale = (typeof locales)[number];
export type Messages = typeof en;
export type MessageKey = keyof Messages;

const parity: Record<keyof typeof ru, string> = en;
void parity;

export const messages: Record<Locale, Messages> = { en, ru };
export const translate = (locale: Locale): Messages => messages[locale];
