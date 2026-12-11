import type { ParticipantDto, RemindResult } from '@/lib/api/types';

/** Same window the server enforces: one reminder per member per case per 24 h. */
const REMIND_THROTTLE_MS = 24 * 60 * 60 * 1000;

export function isLate(p: ParticipantDto): boolean {
  return p.participant && (p.status === 'NONE' || p.status === 'REJECTED');
}

/** Late and reachable: the people a reminder can actually go to. */
export function canRemind(p: ParticipantDto): boolean {
  return isLate(p) && p.reachable && !recentlyReminded(p);
}

export function recentlyReminded(p: ParticipantDto): boolean {
  return p.lastReminderAt !== null && Date.now() - new Date(p.lastReminderAt).getTime() < REMIND_THROTTLE_MS;
}

export function remindSummary(r: RemindResult, realDelivery = true, what: 'relance' | 'avis' = 'relance'): string {
  const s = r.sent > 1 ? 's' : '';
  const noun = what === 'avis' ? 'avis' : `relance${s}`;
  const e = what === 'avis' ? s : `e${s}`;
  const parts = [realDelivery ? `${r.sent} ${noun} envoyé${e}` : `${r.sent} ${noun} enregistré${e} (mode journal, non envoyé${e})`];
  if (r.throttled > 0) parts.push(`${r.throttled} déjà contacté${r.throttled > 1 ? 's' : ''} il y a moins de 24 h`);
  if (r.unreachable > 0) parts.push(`${r.unreachable} sans courriel ou compte révoqué`);
  if (r.notLate > 0) parts.push(`${r.notLate} déjà à jour`);
  return parts.join(' · ') + '.';
}
