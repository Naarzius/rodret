/** Assignment is explicit and account-based, never inferred from names or scope. */
export function medverkandeIds(ids: readonly string[] = [], huvudansvarig?: string | null): string[] {
  return [...new Set(ids)].filter((id) => id.length > 0 && id !== huvudansvarig);
}