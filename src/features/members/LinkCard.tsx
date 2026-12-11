import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

/**
 * An invitation or activation link, shown once, right after it is created. Until real email delivery is switched on the
 * treasurer must pass it on themselves (WhatsApp, SMS…), so the copy button matters more than it looks.
 */
export function LinkCard({
  email,
  url,
  realDelivery,
  onDismiss,
  kind = 'invitation',
}: {
  email: string;
  url: string;
  realDelivery: boolean;
  onDismiss: () => void;
  /** An activation link is for an account that already exists; the copy differs, not the rules. */
  kind?: 'invitation' | 'activation';
}) {
  const [copied, setCopied] = useState(false);
  return (
    <Card className="border-l-4 border-l-accent">
      <p className="text-[13px] font-extrabold text-ink">{kind === 'invitation' ? 'Invitation prête' : "Lien d'activation prêt"} pour {email}</p>
      <p className="mt-1 text-[12px] text-ink-muted">
        {realDelivery
          ? 'Un courriel contenant ce lien vient de lui être envoyé. Vous pouvez aussi le transmettre vous-même.'
          : "Les courriels ne sont pas encore réellement envoyés : transmettez ce lien vous-même (WhatsApp, SMS, courriel personnel)."}
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          readOnly
          value={url}
          aria-label={kind === 'invitation' ? "Lien d'invitation" : "Lien d'activation"}
          onFocus={(event) => event.currentTarget.select()}
          className="h-10 min-w-0 flex-1 rounded-[var(--radius-input)] border border-border-subtle bg-surface-sunken px-3 font-mono text-[12px] text-ink"
        />
        <Button
          size="sm"
          onClick={() => {
            void navigator.clipboard.writeText(url).then(() => setCopied(true));
          }}
        >
          {copied ? 'Copié ✓' : 'Copier le lien'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onDismiss}>
          Fermer
        </Button>
      </div>
      <p className="mt-2 text-[11px] text-ink-faint">Ce lien ne sera plus affiché : copiez-le maintenant ou renvoyez-le plus tard.</p>
    </Card>
  );
}
