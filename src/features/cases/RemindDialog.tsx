import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { adminApi, casesApi } from '@/lib/api/endpoints';
import { errorMessage } from '@/lib/api/client';
import type { RemindResult } from '@/lib/api/types';
import { formatAge, formatDate } from '@/lib/format';
import { queries } from '@/lib/query/keys';
import { canRemind, isLate } from './reminders';

/**
 * Payment reminders from the Courriels screen: choose an open case, then which late members to chase.
 * The same action as "Relancer" on the case itself, put where the client looked for it.
 */
export function RemindDialog({ onClose, onSent }: { onClose: () => void; onSent: (result: RemindResult) => void }) {
  const queryClient = useQueryClient();
  const [pickedCase, setPickedCase] = useState<string | null>(null);
  // null = untouched, meaning everyone who can be reminded.
  const [chosen, setChosen] = useState<Set<string> | null>(null);

  const cases = useQuery({ queryKey: queries.cases.list('active').queryKey, queryFn: () => casesApi.list('active') });
  const caseId = pickedCase ?? cases.data?.items[0]?.id ?? '';
  const roster = useQuery({
    queryKey: queries.admin.participants(caseId).queryKey,
    queryFn: () => adminApi.participants(caseId),
    enabled: caseId !== '',
  });

  const late = (roster.data?.items ?? []).filter(isLate);
  const available = late.filter(canRemind).map((p) => p.memberId);
  const selected = available.filter((id) => chosen === null || chosen.has(id));

  const remind = useMutation({
    mutationFn: () => adminApi.remind(caseId, selected),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ['admin'] });
      onSent(result);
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
      title="Envoyer un rappel"
      description="Rappel de paiement aux membres qui n'ont pas encore cotisé. Un seul rappel par membre et par cas toutes les 24 heures."
      busy={remind.isPending}
      onClose={onClose}
    >
      {cases.isLoading ? (
        <LoadingState />
      ) : cases.isError || !cases.data ? (
        <ErrorState message={errorMessage(cases.error)} onRetry={() => void cases.refetch()} />
      ) : cases.data.items.length === 0 ? (
        <EmptyState title="Aucun cas ouvert." hint="Les rappels concernent les cas en cours de collecte." />
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (selected.length > 0) remind.mutate();
          }}
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="remind-case" className="text-[11px] font-extrabold text-ink">Cas</label>
            <select
              id="remind-case"
              value={caseId}
              disabled={remind.isPending}
              onChange={(e) => {
                setPickedCase(e.target.value);
                setChosen(null);
                remind.reset();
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

          {roster.isLoading ? (
            <LoadingState />
          ) : roster.isError || !roster.data ? (
            <ErrorState message={errorMessage(roster.error)} onRetry={() => void roster.refetch()} />
          ) : late.length === 0 ? (
            <EmptyState title="Personne à relancer." hint="Tous les participants de ce cas ont payé ou déclaré leur paiement." />
          ) : (
            <fieldset className="flex flex-col gap-2" disabled={remind.isPending}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <legend className="contents text-[11px] font-extrabold text-ink">
                  Destinataires ({selected.length} / {late.length})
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
              <ul className="max-h-64 overflow-y-auto">
                {late.map((p) => {
                  const blocked = !canRemind(p);
                  return (
                    <li key={p.memberId}>
                      <label
                        className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] ${
                          blocked ? 'opacity-60' : 'cursor-pointer hover:bg-surface-hover'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selected.includes(p.memberId)}
                          disabled={blocked}
                          onChange={() => toggle(p.memberId)}
                          className="size-4 accent-[var(--accent)]"
                        />
                        <span className="font-bold text-ink">{p.fullName}</span>
                        <span className="text-[11px] text-ink-muted">
                          {!p.reachable
                            ? 'sans courriel ou compte révoqué'
                            : p.lastReminderAt
                              ? `relancé ${formatAge(p.lastReminderAt)}`
                              : p.rpnNumber}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              {available.length === 0 && (
                <p className="text-[12px] text-ink-muted">Personne à qui envoyer un rappel maintenant : déjà relancés il y a moins de 24 heures, ou injoignables par courriel.</p>
              )}
            </fieldset>
          )}

          {remind.isError && (
            <p role="alert" className="text-[12px] font-semibold text-urgent-ink">{errorMessage(remind.error)}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={remind.isPending} onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" loading={remind.isPending} disabled={selected.length === 0}>
              Envoyer le rappel ({selected.length})
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
