/**
 * Counts Unicode code points, matching Postgres `char_length` so the app and the
 * database apply the same character limit.
 */
export function countUnicodeCodePoints(candidateText: string): number {
  return Array.from(candidateText).length;
}
