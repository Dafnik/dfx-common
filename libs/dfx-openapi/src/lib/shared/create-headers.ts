import { HttpHeaders } from '@angular/common/http';

/**
 * Merge header params described by the schema with explicitly passed headers.
 * Explicit headers win.
 */
export function createHeaders(
  headerParams: Record<string, unknown> | undefined,
  headers: HttpHeaders | Record<string, string | string[]> | undefined,
): HttpHeaders {
  let merged = new HttpHeaders();

  for (const [name, value] of Object.entries(headerParams ?? {})) {
    if (value !== undefined && value !== null) {
      merged = merged.set(name, serializeHeaderParam(value));
    }
  }

  const explicit = headers instanceof HttpHeaders ? headers : new HttpHeaders(headers);
  for (const name of explicit.keys()) {
    merged = merged.set(name, explicit.getAll(name) ?? []);
  }

  return merged;
}

/** Header params always use the "simple" style. @see https://swagger.io/docs/specification/serialization/#header */
function serializeHeaderParam(value: unknown): string {
  return typeof value === 'object' && !Array.isArray(value) ? Object.entries(value as object).join(',') : String(value);
}
