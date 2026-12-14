import { useState } from 'react';
import { usePublicConfig } from '@/lib/api/publicConfig';
import { errorMessage } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/AuthContext';

/**
 * The demo's published accounts (db/demo/reset.sql in rpn-api), one click each.
 *
 * Rendered only when /api/config says this is the demo, so a real association's login page never
 * shows it. The password is the demo's public throwaway one, never valid anywhere real.
 */
const DEMO_PASSWORD = 'password123';

const ACCOUNTS = [
  {
    email: 'adele@demo.rpn',
    role: 'Administratrice',
    name: 'Adèle FOTSO',
    access: 'Tout le tableau de bord, y compris révoquer des comptes',
  },
  {
    email: 'tresorier@demo.rpn',
    role: 'Trésorière',
    name: 'Marie NDONGO',
    access: 'Dossiers, paiements à confirmer, courriels et finances',
  },
  {
    email: 'membre@demo.rpn',
    role: 'Membre',
    name: 'Lionel BIYA',
    access: 'Ses dossiers, ses cotisations et ses preuves de paiement',
  },
] as const;

export function DemoAccounts() {
  const config = usePublicConfig();
  const { login } = useAuth();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!config.data?.demo) return null;

  async function signInAs(email: string) {
    setPending(email);
    setError(null);
    try {
      // RedirectIfAuthenticated takes the new session to the right home screen.
      await login(email, DEMO_PASSWORD);
    } catch (failure) {
      setError(errorMessage(failure, 'Connexion impossible pour ce compte de démonstration.'));
      setPending(null);
    }
  }

  return (
    <section
      aria-labelledby="demo-accounts-title"
      className="mt-5 rounded-[var(--radius-card)] border border-border-subtle bg-surface-raised p-4 shadow-[var(--shadow-card)]"
    >
      <h2 id="demo-accounts-title" className="text-[11px] font-extrabold tracking-wider text-ink-muted uppercase">
        Comptes de démonstration
      </h2>
      <p className="mt-1 text-[11px] text-ink-muted">
        Mot de passe pour tous : <code className="font-bold text-ink">{DEMO_PASSWORD}</code>
      </p>
      <ul className="mt-3 flex flex-col gap-2">
        {ACCOUNTS.map((account) => (
          <li key={account.email}>
            <button
              type="button"
              disabled={pending !== null}
              onClick={() => void signInAs(account.email)}
              className="flex w-full items-center justify-between gap-3 rounded-lg border border-border-subtle px-3 py-2.5 text-left transition-colors hover:border-accent hover:bg-accent-pale disabled:opacity-60"
            >
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-ink">
                  {account.role} · {account.name}
                </span>
                <span className="block text-[11px] text-ink-muted">{account.access}</span>
                <span className="block truncate text-[11px] text-ink-muted">{account.email}</span>
              </span>
              <span className="shrink-0 text-[11px] font-extrabold text-accent">
                {pending === account.email ? 'Connexion…' : 'Se connecter →'}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-center text-xs font-semibold text-urgent-ink">
          {error}
        </p>
      )}
    </section>
  );
}
