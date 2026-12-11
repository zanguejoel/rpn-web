import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FilterChips } from '@/components/ui/FilterChips';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { AccountBadge } from '@/features/members/AccountBadge';
import { AccountStatusDialog } from '@/features/members/AccountStatusDialog';
import { ActivationDialog } from '@/features/members/ActivationDialog';
import { AddMemberDialog } from '@/features/members/AddMemberDialog';
import { LinkCard } from '@/features/members/LinkCard';
import { adminApi } from '@/lib/api/endpoints';
import { errorMessage } from '@/lib/api/client';
import type { CreatedMemberDto, MemberDto } from '@/lib/api/types';
import { ROLE_LABEL } from '@/features/members/labels';
import { formatCents } from '@/lib/format';
import { useAuth } from '@/lib/auth/AuthContext';
import { queries } from '@/lib/query/keys';

type Filter = 'all' | 'owing' | 'revoked';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Tous' },
  { value: 'owing', label: 'Doivent un paiement' },
  { value: 'revoked', label: 'Révoqués' },
];

export default function AdminMembers() {
  const { member: me } = useAuth();
  const isAdmin = me?.role === 'ADMIN';

  const [adding, setAdding] = useState(false);
  const [activating, setActivating] = useState<MemberDto | null>(null);
  const [confirming, setConfirming] = useState<MemberDto | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const members = useQuery({
    queryKey: queries.admin.members(0).queryKey,
    queryFn: () => adminApi.members(0, 200),
  });
  const delivery = useQuery({ queryKey: queries.admin.emailDelivery.queryKey, queryFn: adminApi.emailDelivery });
  const realDelivery = delivery.data?.realDelivery ?? true;

  const balances = useQuery({ queryKey: queries.admin.memberBalances.queryKey, queryFn: adminApi.memberBalances });
  const owed = new Map((balances.data ?? []).map((b) => [b.memberId, b]));
  const rows = (members.data?.items ?? []).filter((m) =>
    filter === 'owing' ? owed.has(m.id) : filter === 'revoked' ? m.status !== 'ACTIVE' : true,
  );

  function showResult(result: CreatedMemberDto, verb: string) {
    setAdding(false);
    setActivating(null);
    setNote(`${result.member.fullName} (${result.member.rpnNumber}) ${verb}.`);
    setLink(result.activationUrl && result.member.email ? { email: result.member.email, url: result.activationUrl } : null);
  }

  return (
    <section className="flex flex-col gap-5">
      <PageHeader
        title="Membres"
        subtitle={members.data ? `${members.data.totalItems} membre(s)` : undefined}
        actions={<Button onClick={() => setAdding(true)}>Ajouter un membre</Button>}
      />

      {note && (
        <p role="status" className="rounded-[var(--radius-card)] bg-accent-pale px-4 py-2.5 text-[13px] font-semibold text-accent">
          {note}
        </p>
      )}
      {link && <LinkCard kind="activation" email={link.email} url={link.url} realDelivery={realDelivery} onDismiss={() => setLink(null)} />}

      <FilterChips label="Filtrer les membres" options={FILTERS} value={filter} onChange={setFilter} />

      {members.isLoading ? (
        <LoadingState />
      ) : members.isError ? (
        <ErrorState message={errorMessage(members.error)} onRetry={() => void members.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title={filter === 'all' ? 'Aucun membre.' : filter === 'owing' ? 'Personne ne doit de paiement.' : 'Aucun compte révoqué.'} />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead className="border-b border-border-subtle text-[11px] font-extrabold tracking-wide text-ink-muted uppercase">
              <tr>
                <th className="px-4 py-3">N° RPN</th>
                <th className="px-4 py-3">Nom</th>
                <th className="px-4 py-3">Courriel</th>
                <th className="px-4 py-3">Rôle</th>
                <th className="px-4 py-3">Compte</th>
                <th className="numeric px-4 py-3 text-right">Doit</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {rows.map((m) => {
                const active = m.status === 'ACTIVE';
                // A treasurer manages members only, as with invitations; the server enforces it too.
                const canManage = isAdmin || m.role === 'MEMBER';
                return (
                  <tr key={m.id} className={`align-top hover:bg-surface-hover ${active ? '' : 'text-ink-muted'}`}>
                    <td className="tabular px-4 py-3 font-bold text-pending-ink">{m.rpnNumber}</td>
                    <td className="px-4 py-3">
                      <Link to={`/admin/membres/${m.id}`} className="font-extrabold text-ink hover:text-accent hover:underline">
                        {m.fullName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{m.email ?? '—'}</td>
                    <td className="px-4 py-3">
                      <Badge tone={m.role === 'MEMBER' ? 'neutral' : 'confirmed'}>{ROLE_LABEL[m.role]}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <AccountBadge member={m} />
                    </td>
                    <td className="numeric px-4 py-3 text-right">
                      {owed.has(m.id) ? (
                        <span className="font-bold text-urgent-ink">
                          {formatCents(owed.get(m.id)!.owedCents)}
                          <span className="block text-[11px] font-normal text-ink-muted">
                            {owed.get(m.id)!.owedCases} cas
                          </span>
                        </span>
                      ) : (
                        <span className="text-ink-faint">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        {active && !m.accountActivated && canManage && (
                          <Button size="sm" variant="secondary" onClick={() => setActivating(m)}>
                            {m.email ? "Renvoyer l'activation" : 'Ajouter un courriel'}
                          </Button>
                        )}
                        {isAdmin && m.id !== me?.id && (
                          <Button size="sm" variant="ghost" onClick={() => setConfirming(m)}>
                            {active ? 'Révoquer' : 'Réactiver'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {adding && (
        <AddMemberDialog canChooseRole={isAdmin} onClose={() => setAdding(false)} onCreated={(r) => showResult(r, 'a été ajouté')} />
      )}
      {activating && (
        <ActivationDialog member={activating} onClose={() => setActivating(null)} onSent={(r) => showResult(r, "a reçu un nouveau lien d'activation")} />
      )}

      {confirming && (
        <AccountStatusDialog
          member={confirming}
          onClose={() => setConfirming(null)}
          onDone={(updated, revoked) => {
            setConfirming(null);
            setNote(revoked ? `Le compte de ${updated.fullName} est révoqué.` : `Le compte de ${updated.fullName} est réactivé.`);
          }}
        />
      )}
    </section>
  );
}
