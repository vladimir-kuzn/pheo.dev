export function measurementId(value = process.env.GA_MEASUREMENT_ID): string | undefined {
  if (!value) return undefined;
  if (!/^G-[A-Z0-9]+$/.test(value)) throw new Error('Invalid GA_MEASUREMENT_ID');
  return value;
}

export function metrikaId(value = process.env.PUBLIC_YANDEX_METRIKA_ID): number | undefined {
  if (!value) return undefined;
  const id = Number(value);
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(id))
    throw new Error('Invalid PUBLIC_YANDEX_METRIKA_ID');
  return id;
}
