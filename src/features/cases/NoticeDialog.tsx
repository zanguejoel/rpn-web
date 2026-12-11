import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FilterChips } from '@/components/ui/FilterChips';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { adminApi, casesApi } from '@/lib/api/endpoints';
import { errorMessage } from '@/lib/api/client';
import type { NoticeAudience, RemindResult } from '@/lib/api/types';
import { formatAge, formatDate } from '@/lib/format';
import { queries } from '@/lib/query/keys';
import { canRemind, isLate } from './reminders';

const AUDIENCES: { value: NoticeAudience; label: string }[] = [
  { value: 'UNPAID', label: 'Non payés' },
  { value: 'PARTICIPANTS', label: 'Tous les participants' },
  { value: 'ALL_MEMBERS', label: 'Tous les membres' },
];

const AUDIENCE_HINT: Record<NoticeAudience, string> = {
  UNPAID: 'Rappel de paiement à ceux qui n’ont pas encore cotisé.',
  PARTICIPANTS: 'Ceux qui doivent cotiser reçoivent le montant et la date limite ; ceux qui ont payé sont remerciés.',
  ALL_MEMBERS: 'Les participants comme ci-dessus ; les autres membres actifs le reçoivent à titre d’information.',
};

/**
 * Notices about open cases, from the Courriels screen: the client wanted that screen to be where members
 * are told about cases in progress. Payment reminders are the "Non payés" audience.
 */
export function NoticeDialog({ onClose, onSent }: { onClose: () => void; onSent: (result: RemindResult, audience: NoticeAudience) => void }) {
  const queryClient = useQueryClient();
  const [pickedCase, setPickedCase] = useState<string | null>(null);
  const [audience, setAudience] = useState<NoticeAudience>('PARTICIPANTS');
  const [note, setNote] = useState('');
  // null = untouched, meaning everyone who can be reminded. Unpaid audience only.
  const [chosen, setChosen] = useState<Set<string> | null>(null);

  const cases = useQuery({ queryKey: queries.cases.list('active').queryKey, queryFn: () => casesApi.list('active') });
  const caseId = pickedCase ?? cases.data?.items[0]?.id ?? '';
  const roster = useQuery({
    queryKey: queries.admin.participants(caseId).queryKey,
    queryFn: () => adminApi.participants(caseId),
    enabled: caseId !== '',
  });
  const members = useQuery({
    queryKey: queries.admin.members(0).queryKey,
    queryFn: () => adminApi.members(0, 200),
    enabled: audience === 'ALL_MEMBERS',
  });

  const items = roster.data?.items ?? [];
  const late = items.filter(isLate);
  const available = late.filter(canRemind).map((p) => p.memberId);
  const selected = available.filter((id) => chosen === null || chosen.has(id));
  const participants = items.filter((p) => p.participant);
  const reachableParticipants = participants.filter((p) => p.reachable).length;
  const reachableMembers = new Set([
    ...participants.filter((p) => p.reachable).map((p) => p.memberId),
    ...(members.data?.items ?? []).filter((m) => m.status === 'ACTIVE' && m.email).map((m) => m.id),
  ]).size;
  const recipients = audience === 'UNPAID' ? selected.length : audience === 'PARTICIPANTS' ? reachableParticipants : reachableMembers;

  const send = useMutation({
    mutationFn: () =>
      adminApi.notify(caseId, {
        audience,
        ...(audience === 'UNPAID' ? { memberIds: selected } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      }),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ['admin'] });
      onSent(result, audience);
    },
  });

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setChosen(next);
  }

  return (
    <Dialog
      title="Envoyer un avis"
      description="Informer les membres d'un cas en cours. Au plus un message par membre et par cas toutes les 24 heures."
      busy={send.isPending}
      onClose={onClose}
    >
      {cases.isLoading ? (
        <LoadingState />
      ) : cases.isError || !cases.data ? (
        <ErrorState message={errorMessage(cases.error)} onRetry={() => void cases.refetch()} />
      ) : cases.data.items.length === 0 ? (
        <EmptyState title="Aucun cas ouvert." hint="Les avis concernent les cas en cours de collecte." />
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (recipients > 0) send.mutate();
          }}
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="notice-case" className="text-[11px] font-extrabold text-ink">Cas</label>
            <select
              id="notice-case"
              value={caseId}
              disabled={send.isPending}
              onChange={(e) => {
                setPickedCase(e.target.value);
                setChosen(null);
                send.reset();
              }}
              className="h-12 rounded-[var(--radius-input)] border-[1.5px] border-border-subtle bg-surface-raised px-3 text-sm font-semibold text-ink"
            >
              {cases.data.items.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.deceasedName} · échéance {formatDate(c.deadline)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-extrabold text-ink">Destinataires</span>
            <FilterChips label="Destinataires" options={AUDIENCES} value={audience} onChange={(a) => { setAudience(a); send.reset(); }} />
            <p className="text-[11px] text-ink-muted">{AUDIENCE_HINT[audience]}</p>
          </div>

          {roster.isLoading ? (
            <LoadingState />
          ) : roster.isError || !roster.data ? (
            <ErrorState message={errorMessage(roster.error)} onRetry={() => void roster.refetch()} />
          ) : audience !== 'UNPAID' ? (
            <p className="rounded-[var(--radius-input)] bg-surface-sunken px-3 py-2 text-[12px] text-ink">
              <strong>{recipients}</strong> destinataire{recipients > 1 ? 's' : ''} joignable{recipients > 1 ? 's' : ''} par courriel.
              Les personnes déjà contactées pour ce cas il y a moins de 24 heures seront ignorées.
            </p>
          ) : late.length === 0 ? (
            <EmptyState title="Personne à relancer." hint="Tous les participants de ce cas ont payé ou déclaré leur paiement." />
          ) : (
            <fieldset className="flex flex-col gap-2" disabled={send.isPending}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <legend className="contents text-[11px] font-extrabold text-ink">
                  Non payés ({selected.length} / {late.length})
                </legend>
                <div className="flex gap-3 text-[12px] font-extrabold">
                  <button type="button" className="text-accent hover:underline" onClick={() => setChosen(null)}>
                    Tout cocher
                  </button>
                  <button type="button" className="text-ink-muted hover:underline" onClick={() => setChosen(new Set())}>
                    Tout décocher
                  </button>
                </div>
              </div>
              <ul className="max-h-56 overflow-y-auto">
                {late.map((p) => {
                  const blocked = !canRemind(p);
                  return (
                    <li key={p.memberId}>
                      <label className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] ${blocked ? 'opacity-60' : 'cursor-pointer hover:bg-surface-hover'}`}>
                        <input
                          type="checkbox"
                          checked={selected.includes(p.memberId)}
                          disabled={blocked}
                          onChange={() => toggle(p.memberId)}
                          className="size-4 accent-[var(--accent)]"
                        />
                        <span className="font-bold text-ink">{p.fullName}</span>
                        <span className="text-[11px] text-ink-muted">
                          {!p.reachable ? 'sans courriel ou compte révoqué' : p.lastReminderAt ? `contacté ${formatAge(p.lastReminderAt)}` : p.rpnNumber}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="notice-note" className="text-[11px] font-extrabold text-ink">Message (facultatif)</label>
            <textarea
              id="notice-note"
              rows={3}
              maxLength={1000}
              value={note}
              disabled={send.isPending}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ajouté au courriel, au-dessus du montant et de la date limite."
              className="rounded-[var(--radius-input)] border-[1.5px] border-border-subtle bg-surface-raised p-3 text-sm text-ink placeholder:text-ink-faint"
            />
          </div>

          {send.isError && <p role="alert" className="text-[12px] font-semibold text-urgent-ink">{errorMessage(send.error)}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={send.isPending} onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" loading={send.isPending} disabled={recipients === 0 || roster.isLoading}>
              Envoyer ({recipients})
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
