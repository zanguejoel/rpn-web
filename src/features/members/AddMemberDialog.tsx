import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { TextField } from '@/components/ui/TextField';
import { adminApi } from '@/lib/api/endpoints';
import { errorMessage } from '@/lib/api/client';
import type { CreatedMemberDto, Role } from '@/lib/api/types';

/**
 * Adds a member from the admin's own account. The admin never sets a password: with an email the member
 * gets an activation link; without one they cannot sign in and the treasurer records their payments.
 */
export function AddMemberDialog({
  canChooseRole,
  onClose,
  onCreated,
}: {
  canChooseRole: boolean;
  onClose: () => void;
  onCreated: (created: CreatedMemberDto) => void;
}) {
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('MEMBER');

  const create = useMutation({
    mutationFn: () =>
      adminApi.createMember({
        fullName: fullName.trim(),
        email: email.trim() === '' ? null : email.trim(),
        role: canChooseRole ? role : 'MEMBER',
      }),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ['admin'] });
      onCreated(created);
    },
  });

  return (
    <Dialog
      title="Ajouter un membre"
      description="Le membre reçoit un numéro RPN et rejoint la liste des membres actifs."
      busy={create.isPending}
      onClose={onClose}
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (fullName.trim()) create.mutate();
        }}
      >
        <TextField label="Nom complet" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Prénom NOM" />
        <TextField
          label="Adresse courriel (facultative)"
          type="email"
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          hint={
            email.trim()
              ? 'Le membre recevra un lien pour choisir son mot de passe.'
              : 'Sans courriel, le membre ne pourra pas se connecter : le trésorier enregistrera ses paiements. Vous pourrez ajouter une adresse plus tard.'
          }
        />
        {canChooseRole && (
          <label className="flex flex-col gap-1.5 text-[11px] font-extrabold text-ink">
            Rôle
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className="h-12 rounded-[var(--radius-input)] border-[1.5px] border-border-subtle bg-surface-raised px-3 text-sm font-semibold text-ink"
            >
              <option value="MEMBER">Membre</option>
              <option value="TREASURER">Trésorier</option>
              <option value="ADMIN">Administrateur</option>
            </select>
          </label>
        )}
        {create.isError && (
          <p role="alert" className="text-[12px] font-semibold text-urgent-ink">{errorMessage(create.error)}</p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" disabled={create.isPending} onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" loading={create.isPending} disabled={!fullName.trim()}>
            Ajouter
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
