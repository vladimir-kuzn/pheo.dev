import en from './en.json';
import ru from './ru.json';

export type Locale = 'en' | 'ru';
export type Messages = typeof en;
export type MessageKey = keyof Messages;

export const messages: Record<Locale, Messages> = { en, ru };
export const translate = (locale: Locale): Messages => messages[locale];
