/** Bounds the server enforces on the urgency delay. */
export const URGENCY_MIN = 1;
export const URGENCY_MAX = 90;

/** The whole number of days typed in, or null when it is not one the server would accept. */
export function parseUrgencyDays(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const days = Number(trimmed);
  return days >= URGENCY_MIN && days <= URGENCY_MAX ? days : null;
}
