export function getWsCorsOrigin(): string[] | boolean {
  const raw = process.env.CORS_ORIGINS ?? '';
  const origins = raw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (origins.length > 0) {
    return origins;
  }

  return process.env.NODE_ENV === 'production' ? false : true;
}
