const entities: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

export function xml(value: string): string {
  for (const char of value) {
    const code = char.codePointAt(0);
    if (
      code === undefined ||
      !(
        code === 9 ||
        code === 10 ||
        code === 13 ||
        (code >= 32 && code <= 0xd7ff) ||
        (code >= 0xe000 && code <= 0xfffd) ||
        (code >= 0x10000 && code <= 0x10ffff)
      )
    ) {
      throw new Error('Invalid XML 1.0 character');
    }
  }
  return value.replace(/[&<>"']/g, (c) => entities[c] ?? c);
}
