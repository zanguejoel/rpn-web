import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { adminApi } from '@/lib/api/endpoints';
import { errorMessage } from '@/lib/api/client';
import type { MemberDto } from '@/lib/api/types';

/** Confirms revoking or restoring an account. Admins only; the server refuses it on oneself. */
export function AccountStatusDialog({
  member,
  onClose,
  onDone,
}: {
  member: MemberDto;
  onClose: () => void;
  onDone: (updated: MemberDto, revoked: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const revoke = member.status === 'ACTIVE';
  const status = useMutation({
    mutationFn: () => (revoke ? adminApi.deactivateMember(member.id) : adminApi.reactivateMember(member.id)),
    onSuccess: async (updated) => {
      await queryClient.invalidateQueries({ queryKey: ['admin'] });
      onDone(updated, revoke);
    },
  });

  return (
    <Dialog
      title={revoke ? 'Révoquer ce compte ?' : 'Réactiver ce compte ?'}
      busy={status.isPending}
      onClose={onClose}
      description={
        revoke ? (
          <>
            <strong>{member.fullName}</strong> ne pourra plus se connecter et sera déconnecté de tous ses appareils. Ses
            paiements restent enregistrés. Il reste sur les cas déjà ouverts, mais ne reçoit plus de rappels et ne fera
            pas partie des prochains cas. Vous pourrez le réactiver.
          </>
        ) : (
          <>
            <strong>{member.fullName}</strong> pourra de nouveau se connecter et fera partie des prochains cas.
          </>
        )
      }
    >
      {status.isError && <p role="alert" className="mb-3 text-[12px] font-semibold text-urgent-ink">{errorMessage(status.error)}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose} disabled={status.isPending}>
          Annuler
        </Button>
        <Button variant={revoke ? 'danger' : 'primary'} loading={status.isPending} onClick={() => status.mutate()}>
          {revoke ? 'Révoquer' : 'Réactiver'}
        </Button>
      </div>
    </Dialog>
  );
}
