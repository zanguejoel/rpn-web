import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { Badge, CaseBadge, ContributionBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { TextField } from '@/components/ui/TextField';
import { METHOD_LABEL } from '@/components/ContributionRow';
import { AccountBadge } from '@/features/members/AccountBadge';
import { AccountStatusDialog } from '@/features/members/AccountStatusDialog';
import { ActivationDialog } from '@/features/members/ActivationDialog';
import { LinkCard } from '@/features/members/LinkCard';
import { ROLE_LABEL } from '@/features/members/labels';
import { ProofViewer } from '@/features/validation/ProofViewer';
import { adminApi } from '@/lib/api/endpoints';
import { errorMessage } from '@/lib/api/client';
import type { MemberCaseDto, MemberDetailDto, Role } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/AuthContext';
import { formatCents, formatDate, formatDateTime } from '@/lib/format';
import { queries } from '@/lib/query/keys';

/** One member: their account, which an officer can correct, and their money across every case. */
export default function AdminMemberDetail() {
  const { memberId = '' } = useParams();
  const detail = useQuery({ queryKey: queries.admin.member(memberId).queryKey, queryFn: () => adminApi.memberDetail(memberId) });

  return (
    <section className="flex flex-col gap-5">
      <Link to="/admin/membres" className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-ink-muted hover:text-ink">
        <ArrowLeft size={14} aria-hidden="true" /> Membres
      </Link>
      {detail.isLoading ? (
        <LoadingState />
      ) : detail.isError || !detail.data ? (
        <ErrorState message={errorMessage(detail.error)} onRetry={() => void detail.refetch()} />
      ) : (
        <Loaded detail={detail.data} />
      )}
    </section>
  );
}

function Loaded({ detail }: { detail: MemberDetailDto }) {
  const { member: me } = useAuth();
  const isAdmin = me?.role === 'ADMIN';
  const m = detail.member;
  // A treasurer manages members only, as with invitations; the server enforces it too.
  const canManage = isAdmin || m.role === 'MEMBER';
  const [activating, setActivating] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const delivery = useQuery({ queryKey: queries.admin.emailDelivery.queryKey, queryFn: adminApi.emailDelivery });

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-ink">{m.fullName}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
            <span className="tabular font-bold text-pending-ink">{m.rpnNumber}</span>
            <Badge tone={m.role === 'MEMBER' ? 'neutral' : 'confirmed'}>{ROLE_LABEL[m.role]}</Badge>
            <AccountBadge member={m} />
            <span>· membre depuis le {formatDate(detail.createdAt)}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {m.status === 'ACTIVE' && !m.accountActivated && canManage && (
            <Button variant="secondary" onClick={() => setActivating(true)}>
              {m.email ? "Renvoyer l'activation" : 'Ajouter un courriel'}
            </Button>
          )}
          {isAdmin && m.id !== me?.id && (
            <Button variant="ghost" onClick={() => setConfirming(true)}>
              {m.status === 'ACTIVE' ? 'Révoquer' : 'Réactiver'}
            </Button>
          )}
        </div>
      </div>

      {note && (
        <p role="status" className="rounded-[var(--radius-card)] bg-accent-pale px-4 py-2.5 text-[13px] font-semibold text-accent">
          {note}
        </p>
      )}
      {link && (
        <LinkCard kind="activation" email={link.email} url={link.url} realDelivery={delivery.data?.realDelivery ?? true}
          onDismiss={() => setLink(null)} />
      )}

      <Finances detail={detail} />
      {canManage ? (
        <AccountForm key={`${m.fullName}|${m.email}|${m.role}`} detail={detail} isAdmin={isAdmin} isSelf={m.id === me?.id} onSaved={setNote} />
      ) : (
        <Card>
          <p className="text-[13px] text-ink-muted">Seul un administrateur peut modifier le compte d'un trésorier ou d'un administrateur.</p>
        </Card>
      )}

      {activating && (
        <ActivationDialog
          member={m}
          onClose={() => setActivating(false)}
          onSent={(r) => {
            setActivating(false);
            setNote(`${r.member.fullName} a reçu un nouveau lien d'activation.`);
            setLink(r.activationUrl && r.member.email ? { email: r.member.email, url: r.activationUrl } : null);
          }}
        />
      )}
      {confirming && (
        <AccountStatusDialog
          member={m}
          onClose={() => setConfirming(false)}
          onDone={(updated, revoked) => {
            setConfirming(false);
            setNote(revoked ? `Le compte de ${updated.fullName} est révoqué.` : `Le compte de ${updated.fullName} est réactivé.`);
          }}
        />
      )}
    </>
  );
}

function Finances({ detail }: { detail: MemberDetailDto }) {
  const f = detail.finances;
  const [proof, setProof] = useState<MemberCaseDto | null>(null);
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="font-display text-base font-bold text-ink">Finances</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <Figure label="Total payé" value={formatCents(f.paidCents)} hint={`${f.paidCases} cas sur ${f.cases}`} tone="confirmed" />
        <Figure label="À confirmer" value={formatCents(f.pendingCents)} tone={f.pendingCents > 0 ? 'pending' : undefined}
          hint="Paiements déclarés, en attente de validation" />
        <Figure label="Reste dû" value={formatCents(f.owedCents)} tone={f.owedCents > 0 ? 'urgent' : undefined}
          hint={f.owedCases > 0 ? `${f.owedCases} cas en cours non payé${f.owedCases > 1 ? 's' : ''}` : 'À jour sur les cas en cours'} />
      </div>

      {f.items.length === 0 ? (
        <EmptyState title="Aucun cas pour ce membre." hint="Il fera partie des prochains cas ouverts." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead className="border-b border-border-subtle text-[11px] font-extrabold tracking-wide text-ink-muted uppercase">
              <tr>
                <th className="py-2 pr-4">Cas</th>
                <th className="py-2 pr-4">Paiement</th>
                <th className="numeric py-2 pr-4 text-right">Montant</th>
                <th className="py-2 pr-4">Mode · date</th>
                <th className="py-2 text-right">Preuve</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {f.items.map((c) => (
                <tr key={c.caseId} className="align-top">
                  <td className="py-3 pr-4">
                    <Link to={`/admin/cas/${c.caseId}`} className="font-extrabold text-ink hover:text-accent hover:underline">
                      {c.deceasedName}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
                      <span>{c.caseNumber} · échéance {formatDate(c.deadline)}</span>
                      <CaseBadge status={c.caseStatus} urgent={false} />
                    </div>
                    {!c.participant && <p className="mt-1 text-[11px] text-ink-muted">A payé sans faire partie des participants.</p>}
                  </td>
                  <td className="py-3 pr-4">
                    {c.status === 'NONE' ? (
                      c.owedCents > 0 ? <Badge tone="urgent">Non payé</Badge> : <Badge tone="neutral">Non payé</Badge>
                    ) : (
                      <ContributionBadge status={c.status} />
                    )}
                    {c.status === 'REJECTED' && c.rejectionReason && (
                      <p className="mt-1 max-w-56 text-[11px] text-ink-muted">Motif : {c.rejectionReason}</p>
                    )}
                    {c.owedCents > 0 && <p className="mt-1 text-[11px] font-bold text-urgent-ink">Doit {formatCents(c.owedCents)}</p>}
                  </td>
                  <td className="numeric py-3 pr-4 text-right">{c.amountCents != null ? formatCents(c.amountCents) : '—'}</td>
                  <td className="py-3 pr-4 text-ink-muted">
                    {c.method ? (
                      <>
                        {METHOD_LABEL[c.method]}
                        {c.recordedManually && ' · saisi par le trésorier'}
                        {c.declaredAt && <span className="block text-[11px]">{formatDateTime(c.declaredAt)}</span>}
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="py-3 text-right">
                    {c.contributionId && !c.recordedManually ? (
                      <Button size="sm" variant="ghost" onClick={() => setProof(c)}>
                        Voir
                      </Button>
                    ) : (
                      <span className="text-ink-faint">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {proof?.contributionId && (
        <Dialog title={`Preuve · ${proof.deceasedName}`} onClose={() => setProof(null)}>
          <ProofViewer contributionId={proof.contributionId} />
        </Dialog>
      )}
    </Card>
  );
}

function AccountForm({ detail, isAdmin, isSelf, onSaved }: {
  detail: MemberDetailDto;
  isAdmin: boolean;
  isSelf: boolean;
  onSaved: (note: string) => void;
}) {
  const m = detail.member;
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState(m.fullName);
  const [email, setEmail] = useState(m.email ?? '');
  const [role, setRole] = useState<Role>(m.role);

  const name = fullName.trim();
  const mail = email.trim();
  const changed = name !== m.fullName || (mail !== '' && mail !== (m.email ?? '')) || role !== m.role;
  const save = useMutation({
    mutationFn: () =>
      adminApi.updateMember(m.id, {
        ...(name !== m.fullName ? { fullName: name } : {}),
        ...(mail !== '' && mail !== (m.email ?? '') ? { email: mail } : {}),
        ...(role !== m.role ? { role } : {}),
      }),
    onSuccess: async (updated) => {
      await queryClient.invalidateQueries({ queryKey: ['admin'] });
      onSaved(`Le compte de ${updated.fullName} est à jour.`);
    },
  });
  const roleLocked = !isAdmin || isSelf;

  return (
    <Card>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (changed && name) save.mutate();
        }}
      >
        <h2 className="font-display text-base font-bold text-ink">Compte</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Nom complet" value={fullName} maxLength={200} required disabled={save.isPending}
            onChange={(e) => setFullName(e.target.value)} />
          <TextField label="Courriel" type="email" value={email} disabled={save.isPending}
            hint={m.accountActivated ? 'Sert aussi à la connexion : le membre se connectera avec la nouvelle adresse.' : undefined}
            onChange={(e) => setEmail(e.target.value)} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="member-role" className="text-[11px] font-extrabold text-ink">Rôle</label>
            <select
              id="member-role"
              value={role}
              disabled={roleLocked || save.isPending}
              onChange={(e) => setRole(e.target.value as Role)}
              className="h-12 rounded-[var(--radius-input)] border-[1.5px] border-border-subtle bg-surface-raised px-3 text-sm font-semibold text-ink disabled:opacity-60"
            >
              {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                <option key={r} value={r}>{ROLE_LABEL[r]}</option>
              ))}
            </select>
            <p className="text-[11px] text-ink-muted">
              {isSelf ? 'Vous ne pouvez pas changer votre propre rôle.' : !isAdmin ? 'Seul un administrateur change les rôles.'
                : 'Un changement de rôle déconnecte le membre de ses appareils.'}
            </p>
          </div>
        </div>
        {save.isError && <p role="alert" className="text-[12px] font-semibold text-urgent-ink">{errorMessage(save.error)}</p>}
        <div className="flex justify-end">
          <Button type="submit" loading={save.isPending} disabled={!changed || !name}>
            Enregistrer
          </Button>
        </div>
      </form>
    </Card>
  );
}

function Figure({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: 'confirmed' | 'pending' | 'urgent' | undefined }) {
  const color = tone === 'confirmed' ? 'text-confirmed-ink' : tone === 'pending' ? 'text-pending-ink' : tone === 'urgent' ? 'text-urgent-ink' : 'text-ink';
  return (
    <div className="rounded-[var(--radius-input)] bg-surface-sunken p-4">
      <p className="text-[11px] font-extrabold tracking-wide text-ink-muted uppercase">{label}</p>
      <p className={`tabular font-display text-2xl font-bold ${color}`}>{value}</p>
      {hint && <p className="text-[11px] text-ink-muted">{hint}</p>}
    </div>
  );
}
