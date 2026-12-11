import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { TextField } from '@/components/ui/TextField';
import { adminApi } from '@/lib/api/endpoints';
import { errorMessage } from '@/lib/api/client';
import type { CaseDetailDto } from '@/lib/api/types';
import { parseUrgencyDays, URGENCY_MAX, URGENCY_MIN } from './urgency';

/** Gives one case its own urgency delay, or hands it back to the association's default. */
export function UrgencyDialog({ item, onClose }: { item: CaseDetailDto; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [value, setValue] = useState(String(item.urgencyWindowDays));
  const days = parseUrgencyDays(value);

  const save = useMutation({
    mutationFn: (next: number | null) => adminApi.changeUrgency(item.id, next),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['cases'] });
      onClose();
    },
  });

  return (
    <Dialog
      title="Délai d'urgence"
      description={`À partir de combien de jours avant l'échéance le cas ${item.caseNumber} devient-il urgent ?`}
      busy={save.isPending}
      onClose={onClose}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (days !== null) save.mutate(days);
        }}
      >
        <TextField
          label="Jours avant l'échéance"
          type="number"
          inputMode="numeric"
          min={URGENCY_MIN}
          max={URGENCY_MAX}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          error={days === null ? `Indiquez un nombre entre ${URGENCY_MIN} et ${URGENCY_MAX}.` : undefined}
        />
        {save.isError && (
          <p role="alert" className="text-[12px] font-semibold text-urgent-ink">{errorMessage(save.error)}</p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          {item.customUrgencyWindow && (
            <Button type="button" variant="ghost" disabled={save.isPending} onClick={() => save.mutate(null)}>
              Reprendre le délai par défaut
            </Button>
          )}
          <Button type="button" variant="ghost" disabled={save.isPending} onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" loading={save.isPending} disabled={days === null}>
            Enregistrer
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
