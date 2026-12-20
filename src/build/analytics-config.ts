export function measurementId(value = process.env.GA_MEASUREMENT_ID): string | undefined {
  if (!value) return undefined;
  if (!/^G-[A-Z0-9]+$/.test(value)) throw new Error('Invalid GA_MEASUREMENT_ID');
  return value;
}
