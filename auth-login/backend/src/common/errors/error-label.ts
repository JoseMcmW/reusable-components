/** Name and code of an error, to log it: messages and causes may quote addresses, tokens or queries. */
export function errorLabel(error: unknown): string {
  const { name, code } = (error ?? {}) as { name?: string; code?: string };
  return `${name ?? 'unknown error'}${code ? ` (${code})` : ''}`;
}
