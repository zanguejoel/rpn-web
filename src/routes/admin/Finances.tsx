import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { CaseBadge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { FilterChips } from '@/components/ui/FilterChips';
import { PageHeader } from '@/components/ui/PageHeader';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { adminApi } from '@/lib/api/endpoints';
import { errorMessage } from '@/lib/api/client';
import type { CaseFinanceDto } from '@/lib/api/types';
import { formatCents, formatDate } from '@/lib/format';
import { queries } from '@/lib/query/keys';

type Filter = 'all' | 'open' | 'closed';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Tous' },
  { value: 'open', label: 'En cours' },
  { value: 'closed', label: 'Clôturés' },
];

/** The fund's money across every case: collected, awaiting confirmation, still owed. */
export default function AdminFinances() {
  const [filter, setFilter] = useState<Filter>('all');
  const summary = useQuery({ queryKey: queries.admin.finances.queryKey, queryFn: adminApi.finances });

  if (summary.isLoading) return <LoadingState label="Calcul des finances…" />;
  if (summary.isError || !summary.data) {
    return <ErrorState message={errorMessage(summary.error)} onRetry={() => void summary.refetch()} />;
  }

  const { totals, cases } = summary.data;
  const rows = cases.filter((c) => filter === 'all' || (filter === 'open') === (c.status === 'OPEN'));

  return (
    <section className="flex flex-col gap-5">
      <PageHeader
        title="Finances"
        subtitle={`${totals.openCases} cas en cours · ${totals.closedCases} clôturé${totals.closedCases > 1 ? 's' : ''}`}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Collecté (confirmé)" value={formatCents(totals.collectedCents)} tone="confirmed"
          hint={`sur ${formatCents(totals.targetCents)} demandés`} />
        <Stat label="À confirmer" value={formatCents(totals.pendingCents)} tone={totals.pendingCents > 0 ? 'pending' : undefined}
          hint="Paiements déclarés, en attente de validation" to={totals.pendingCents > 0 ? '/admin/validation' : undefined} />
        <Stat label="Reste à percevoir" value={formatCents(totals.outstandingOpenCents)} tone={totals.outstandingOpenCents > 0 ? 'urgent' : undefined}
          hint="Sur les cas en cours" />
        <Stat label="Taux de collecte" value={`${totals.collectionRatePercent} %`}
          hint={totals.shortfallClosedCents > 0 ? `Manque sur cas clôturés : ${formatCents(totals.shortfallClosedCents)}` : 'Tous cas confondus'} />
      </div>

      <FilterChips label="Filtrer les cas" options={FILTERS} value={filter} onChange={setFilter} />

      {rows.length === 0 ? (
        <EmptyState title="Aucun cas dans cette catégorie." />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[900px] text-left text-[13px]">
            <thead className="border-b border-border-subtle text-[11px] font-extrabold tracking-wide text-ink-muted uppercase">
              <tr>
                <th className="px-4 py-3">Cas</th>
                <th className="px-4 py-3">Statut</th>
                <th className="w-48 px-4 py-3">Progression</th>
                <th className="numeric px-4 py-3 text-right">Objectif</th>
                <th className="numeric px-4 py-3 text-right">Collecté</th>
                <th className="numeric px-4 py-3 text-right">À confirmer</th>
                <th className="numeric px-4 py-3 text-right">Reste dû</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {rows.map((c) => (
                <Row key={c.id} item={c} />
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <p className="text-[12px] text-ink-muted">
        Les montants remis aux familles ne sont pas encore enregistrés dans l'application : ce tableau couvre la collecte.
      </p>
    </section>
  );
}

function Row({ item: c }: { item: CaseFinanceDto }) {
  const closed = c.status === 'CLOSED';
  return (
    <tr className="align-top hover:bg-surface-hover">
      <td className="px-4 py-3">
        <Link to={`/admin/cas/${c.id}`} className="font-extrabold text-ink hover:text-accent hover:underline">
          {c.deceasedName}
        </Link>
        <p className="text-[11px] text-ink-muted">
          {c.caseNumber} · échéance {formatDate(c.deadline)}
        </p>
      </td>
      <td className="px-4 py-3">
        <CaseBadge status={c.status} urgent={c.urgent} />
      </td>
      <td className="px-4 py-3">
        <ProgressBar percent={c.progressPercent} label={`Collecte ${c.deceasedName}`} />
        <p className="tabular mt-1 text-[11px] text-ink-muted">
          {c.progressPercent} % · {c.confirmedCount} / {c.participants} payé{c.confirmedCount > 1 ? 's' : ''}
        </p>
      </td>
      <td className="numeric px-4 py-3 text-right">{formatCents(c.targetCents)}</td>
      <td className="numeric px-4 py-3 text-right font-bold text-confirmed-ink">{formatCents(c.collectedCents)}</td>
      <td className="numeric px-4 py-3 text-right">
        {c.pendingCents > 0 ? (
          <span className="font-bold text-pending-ink">
            {formatCents(c.pendingCents)}
            <span className="block text-[11px] font-normal text-ink-muted">{c.pendingCount} preuve{c.pendingCount > 1 ? 's' : ''}</span>
          </span>
        ) : (
          '—'
        )}
      </td>
      <td className={`numeric px-4 py-3 text-right font-bold ${c.outstandingCents > 0 ? 'text-urgent-ink' : 'text-ink-muted'}`}>
        {c.outstandingCents > 0 ? formatCents(c.outstandingCents) : '—'}
        {closed && c.outstandingCents > 0 && <span className="block text-[11px] font-normal text-ink-muted">manque à la clôture</span>}
      </td>
    </tr>
  );
}

function Stat({ label, value, hint, tone, to }: {
  label: string;
  value: string;
  hint?: string | undefined;
  tone?: 'confirmed' | 'pending' | 'urgent' | undefined;
  to?: string | undefined;
}) {
  const color = tone === 'confirmed' ? 'text-confirmed-ink' : tone === 'pending' ? 'text-pending-ink' : tone === 'urgent' ? 'text-urgent-ink' : 'text-ink';
  const body = (
    <Card className="flex h-full flex-col gap-1 p-4">
      <p className="text-[11px] font-extrabold tracking-wide text-ink-muted uppercase">{label}</p>
      <p className={`tabular font-display text-2xl font-bold ${color}`}>{value}</p>
      {hint && <p className="text-[11px] text-ink-muted">{hint}</p>}
    </Card>
  );
  return to ? <Link to={to} className="rounded-[var(--radius-card)] hover:brightness-[0.98]">{body}</Link> : body;
}
