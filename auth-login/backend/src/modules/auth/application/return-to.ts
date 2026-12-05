/** Keeps the cookie that carries it well below the size browsers accept. */
export const RETURN_TO_MAX_BYTES = 1024;

/**
 * Path of the application to land on after signing in; anything that could leave it becomes `/`.
 * Control characters are rejected because URL parsers drop some of them (`/\t/host` reads as `//host`).
 */
export function safeReturnTo(value: unknown): string {
  const isLocalPath =
    typeof value === 'string' &&
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.startsWith('/\\') &&
    !/\p{Cc}/u.test(value) &&
    Buffer.byteLength(value) <= RETURN_TO_MAX_BYTES;
  return isLocalPath ? value : '/';
}
