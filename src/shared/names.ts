/** Names that players give their characters. */
export const NAME_MOST = 16;
/** Tidies up a name: no extra spaces, and only letters of any language, numbers, spaces and . ' - _. Gives null if it cannot be used. */
export function cleanName(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const name = v.normalize('NFC').trim().replace(/\s+/g, ' ');
  return [...name].length <= NAME_MOST && /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'_-]*$/u.test(name) && !/\p{M}{3}/u.test(name) ? name : null;
}
