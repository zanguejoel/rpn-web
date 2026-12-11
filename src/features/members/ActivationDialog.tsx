import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { TextField } from '@/components/ui/TextField';
import { adminApi } from '@/lib/api/endpoints';
import { errorMessage } from '@/lib/api/client';
import type { CreatedMemberDto, MemberDto } from '@/lib/api/types';

/** Adds or corrects the address of an account never activated, and sends a fresh activation link. */
export function ActivationDialog({
  member,
  onClose,
  onSent,
}: {
  member: MemberDto;
  onClose: () => void;
  onSent: (result: CreatedMemberDto) => void;
}) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState(member.email ?? '');

  const send = useMutation({
    mutationFn: () => adminApi.sendActivation(member.id, email.trim()),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ['admin'] });
      onSent(result);
    },
  });

  return (
    <Dialog
      title="Envoyer le lien d'activation"
      description={`${member.fullName} (${member.rpnNumber}) choisira son mot de passe à partir de ce lien, valable 14 jours.`}
      busy={send.isPending}
      onClose={onClose}
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (email.trim()) send.mutate();
        }}
      >
        <TextField label="Adresse courriel" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
        {send.isError && <p role="alert" className="text-[12px] font-semibold text-urgent-ink">{errorMessage(send.error)}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" disabled={send.isPending} onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" loading={send.isPending} disabled={!email.trim()}>
            Envoyer le lien
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
