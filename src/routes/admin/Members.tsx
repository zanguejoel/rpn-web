import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { ActivationDialog } from '@/features/members/ActivationDialog';
import { AddMemberDialog } from '@/features/members/AddMemberDialog';
import { LinkCard } from '@/features/members/LinkCard';
import { adminApi } from '@/lib/api/endpoints';
import { errorMessage } from '@/lib/api/client';
import type { CreatedMemberDto, MemberDto, Role } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/AuthContext';
import { queries } from '@/lib/query/keys';

const ROLE_LABEL: Record<Role, string> = { MEMBER: 'Membre', TREASURER: 'Trésorier', ADMIN: 'Administrateur' };

export default function AdminMembers() {
  const { member: me } = useAuth();
  const isAdmin = me?.role === 'ADMIN';
  const queryClient = useQueryClient();

  const [adding, setAdding] = useState(false);
  const [activating, setActivating] = useState<MemberDto | null>(null);
  const [confirming, setConfirming] = useState<{ member: MemberDto; revoke: boolean } | null>(null);
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const members = useQuery({
    queryKey: queries.admin.members(0).queryKey,
    queryFn: () => adminApi.members(0, 200),
  });
  const delivery = useQuery({ queryKey: queries.admin.emailDelivery.queryKey, queryFn: adminApi.emailDelivery });
  const realDelivery = delivery.data?.realDelivery ?? true;

  const status = useMutation({
    mutationFn: ({ member, revoke }: { member: MemberDto; revoke: boolean }) =>
      revoke ? adminApi.deactivateMember(member.id) : adminApi.reactivateMember(member.id),
    onSuccess: async (updated, { revoke }) => {
      setConfirming(null);
      setNote(revoke ? `Le compte de ${updated.fullName} est révoqué.` : `Le compte de ${updated.fullName} est réactivé.`);
      await queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
  });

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

      {members.isLoading ? (
        <LoadingState />
      ) : members.isError ? (
        <ErrorState message={errorMessage(members.error)} onRetry={() => void members.refetch()} />
      ) : members.data && members.data.items.length === 0 ? (
        <EmptyState title="Aucun membre." />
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
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {members.data?.items.map((m) => {
                const active = m.status === 'ACTIVE';
                // A treasurer manages members only, as with invitations; the server enforces it too.
                const canManage = isAdmin || m.role === 'MEMBER';
                return (
                  <tr key={m.id} className={`align-top hover:bg-surface-hover ${active ? '' : 'text-ink-muted'}`}>
                    <td className="tabular px-4 py-3 font-bold text-pending-ink">{m.rpnNumber}</td>
                    <td className="px-4 py-3 font-extrabold text-ink">{m.fullName}</td>
                    <td className="px-4 py-3 text-ink-muted">{m.email ?? '—'}</td>
                    <td className="px-4 py-3">
                      <Badge tone={m.role === 'MEMBER' ? 'neutral' : 'confirmed'}>{ROLE_LABEL[m.role]}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <AccountBadge member={m} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        {active && !m.accountActivated && canManage && (
                          <Button size="sm" variant="secondary" onClick={() => setActivating(m)}>
                            {m.email ? "Renvoyer l'activation" : 'Ajouter un courriel'}
                          </Button>
                        )}
                        {isAdmin && m.id !== me?.id && (
                          <Button size="sm" variant="ghost" onClick={() => setConfirming({ member: m, revoke: active })}>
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
        <Dialog
          title={confirming.revoke ? 'Révoquer ce compte ?' : 'Réactiver ce compte ?'}
          busy={status.isPending}
          onClose={() => setConfirming(null)}
          description={
            confirming.revoke ? (
              <>
                <strong>{confirming.member.fullName}</strong> ne pourra plus se connecter et sera déconnecté de tous ses
                appareils. Ses paiements restent enregistrés. Il reste sur les cas déjà ouverts, mais ne reçoit plus de
                rappels et ne fera pas partie des prochains cas. Vous pourrez le réactiver.
              </>
            ) : (
              <>
                <strong>{confirming.member.fullName}</strong> pourra de nouveau se connecter et fera partie des prochains cas.
              </>
            )
          }
        >
          {status.isError && <p role="alert" className="mb-3 text-[12px] font-semibold text-urgent-ink">{errorMessage(status.error)}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirming(null)} disabled={status.isPending}>
              Annuler
            </Button>
            <Button
              variant={confirming.revoke ? 'danger' : 'primary'}
              loading={status.isPending}
              onClick={() => status.mutate(confirming)}
            >
              {confirming.revoke ? 'Révoquer' : 'Réactiver'}
            </Button>
          </div>
        </Dialog>
      )}
    </section>
  );
}

function AccountBadge({ member: m }: { member: MemberDto }) {
  if (m.status !== 'ACTIVE') return <Badge tone="urgent">Révoqué</Badge>;
  if (m.accountActivated) return <Badge tone="confirmed">Actif</Badge>;
  if (!m.email) return <Badge tone="neutral">Sans courriel</Badge>;
  return <Badge tone="pending">Activation en attente</Badge>;
}
