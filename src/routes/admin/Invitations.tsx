import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { PageHeader } from '@/components/ui/PageHeader';
import { TextField } from '@/components/ui/TextField';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { AddMemberDialog } from '@/features/members/AddMemberDialog';
import { LinkCard } from '@/features/members/LinkCard';
import { adminApi } from '@/lib/api/endpoints';
import { errorMessage } from '@/lib/api/client';
import type { InvitationDto, InvitationStatus, Role } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/AuthContext';
import { formatDate } from '@/lib/format';
import { queries } from '@/lib/query/keys';

const ROLE_LABEL: Record<Role, string> = { MEMBER: 'Membre', TREASURER: 'Trésorier', ADMIN: 'Administrateur' };

const STATUS: Record<InvitationStatus, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'En attente', tone: 'pending' },
  USED: { label: '★ Acceptée', tone: 'confirmed' },
  EXPIRED: { label: 'Expirée', tone: 'neutral' },
  REVOKED: { label: 'Révoquée', tone: 'urgent' },
};

export default function AdminInvitations() {
  const { member } = useAuth();
  // The server enforces this too: a treasurer who forges a TREASURER invite gets a 403.
  const canChooseRole = member?.role === 'ADMIN';
  const queryClient = useQueryClient();

  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('MEMBER');
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [activation, setActivation] = useState<{ email: string; url: string } | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<InvitationDto | null>(null);

  const list = useQuery({ queryKey: queries.admin.invitations.queryKey, queryFn: adminApi.invitations });
  const delivery = useQuery({ queryKey: queries.admin.emailDelivery.queryKey, queryFn: adminApi.emailDelivery });
  const realDelivery = delivery.data?.realDelivery ?? true;

  const refresh = () => queryClient.invalidateQueries({ queryKey: queries.admin.invitations.queryKey });

  const invite = useMutation({
    mutationFn: () => adminApi.invite(email.trim(), canChooseRole ? role : 'MEMBER'),
    onSuccess: async (created) => {
      if (created.inviteUrl) setLink({ email: created.email, url: created.inviteUrl });
      setEmail('');
      setRole('MEMBER');
      await refresh();
    },
  });
  const resend = useMutation({
    mutationFn: (id: string) => adminApi.resendInvitation(id),
    onSuccess: async (updated) => {
      if (updated.inviteUrl) setLink({ email: updated.email, url: updated.inviteUrl });
      await refresh();
    },
  });
  const revoke = useMutation({
    mutationFn: (id: string) => adminApi.revokeInvitation(id),
    onSuccess: async () => {
      setRevoking(null);
      await refresh();
    },
  });

  return (
    <section className="flex flex-col gap-5">
      <PageHeader
        title="Invitations"
        subtitle="Un nouveau membre reçoit un lien personnel, valable 14 jours, pour créer son compte. Vous pouvez aussi l'ajouter vous-même, avec ou sans courriel."
        actions={
          <Button variant="secondary" onClick={() => setAdding(true)}>
            Ajouter un membre
          </Button>
        }
      />

      <Card>
        <form
          noValidate
          className="flex flex-col gap-4 md:flex-row md:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            if (email.trim()) invite.mutate();
          }}
        >
          <div className="flex-1">
            <TextField
              label="Adresse courriel"
              type="email"
              autoComplete="off"
              placeholder="nouveau.membre@courriel.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          {canChooseRole && (
            <label className="flex flex-col gap-1.5 text-[11px] font-extrabold text-ink">
              Rôle
              <select
                value={role}
                onChange={(event) => setRole(event.target.value as Role)}
                className="h-12 rounded-[var(--radius-input)] border-[1.5px] border-border-subtle bg-surface-raised px-3 text-sm font-semibold text-ink focus:border-accent focus:outline-none"
              >
                <option value="MEMBER">Membre</option>
                <option value="TREASURER">Trésorier</option>
                <option value="ADMIN">Administrateur</option>
              </select>
            </label>
          )}
          <Button type="submit" loading={invite.isPending} disabled={!email.trim()}>
            Envoyer l'invitation
          </Button>
        </form>
        {!canChooseRole && (
          <p className="mt-3 text-[11px] text-ink-muted">
            Les trésoriers invitent des membres. Seul un administrateur peut inviter un trésorier ou un administrateur.
          </p>
        )}
        {invite.isError && (
          <p role="alert" className="mt-3 text-[12px] font-semibold text-urgent-ink">
            {errorMessage(invite.error)}
          </p>
        )}
      </Card>

      {link && (
        <LinkCard email={link.email} url={link.url} realDelivery={realDelivery} onDismiss={() => setLink(null)} />
      )}

      {added && (
        <p role="status" className="rounded-[var(--radius-card)] bg-accent-pale px-4 py-2.5 text-[13px] font-semibold text-accent">
          {added} Retrouvez-le dans Membres.
        </p>
      )}
      {activation && (
        <LinkCard kind="activation" email={activation.email} url={activation.url} realDelivery={realDelivery} onDismiss={() => setActivation(null)} />
      )}
      {adding && (
        <AddMemberDialog
          canChooseRole={canChooseRole}
          onClose={() => setAdding(false)}
          onCreated={(created) => {
            setAdding(false);
            setAdded(`${created.member.fullName} (${created.member.rpnNumber}) a été ajouté.`);
            setActivation(created.activationUrl && created.member.email ? { email: created.member.email, url: created.activationUrl } : null);
          }}
        />
      )}

      {list.isLoading ? (
        <LoadingState label="Chargement des invitations…" />
      ) : list.isError || !list.data ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => void list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyState title="Aucune invitation pour l'instant." hint="Les invitations envoyées apparaîtront ici avec leur statut." />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead className="border-b border-border-subtle text-[11px] font-extrabold tracking-wide text-ink-muted uppercase">
              <tr>
                <th className="px-4 py-3">Courriel</th>
                <th className="px-4 py-3">Rôle</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-4 py-3">Envoyée</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {list.data.map((i) => (
                <tr key={i.id} className="align-top hover:bg-surface-hover">
                  <td className="px-4 py-3">
                    <p className="font-extrabold text-ink">{i.email}</p>
                    {i.invitedByName && <p className="text-[11px] text-ink-muted">par {i.invitedByName}</p>}
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{ROLE_LABEL[i.role]}</td>
                  <td className="px-4 py-3">
                    <Badge tone={STATUS[i.status].tone}>{STATUS[i.status].label}</Badge>
                    {i.status === 'PENDING' && (
                      <p className="mt-1 text-[11px] text-ink-muted">expire le {formatDate(i.expiresAt)}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{formatDate(i.createdAt)}</td>
                  <td className="px-4 py-3">
                    {(i.status === 'PENDING' || i.status === 'EXPIRED') && (
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={resend.isPending && resend.variables === i.id}
                          onClick={() => resend.mutate(i.id)}
                        >
                          Renvoyer
                        </Button>
                        {i.status === 'PENDING' && (
                          <Button size="sm" variant="ghost" onClick={() => setRevoking(i)}>
                            Révoquer
                          </Button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {resend.isError && (
            <p role="alert" className="px-4 pb-3 text-[12px] font-semibold text-urgent-ink">
              {errorMessage(resend.error)}
            </p>
          )}
        </Card>
      )}

      {revoking && (
        <Dialog
          title="Révoquer cette invitation ?"
          busy={revoke.isPending}
          onClose={() => setRevoking(null)}
          description={
            <>
              Le lien envoyé à <strong>{revoking.email}</strong> cessera de fonctionner. Vous pourrez inviter cette
              adresse à nouveau plus tard.
            </>
          }
        >
          {revoke.isError && (
            <p role="alert" className="mb-3 text-[12px] font-semibold text-urgent-ink">{errorMessage(revoke.error)}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRevoking(null)} disabled={revoke.isPending}>
              Annuler
            </Button>
            <Button variant="danger" loading={revoke.isPending} onClick={() => revoke.mutate(revoking.id)}>
              Révoquer
            </Button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
