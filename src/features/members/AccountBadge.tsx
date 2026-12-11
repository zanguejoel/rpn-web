import { Badge } from '@/components/ui/Badge';
import type { MemberDto } from '@/lib/api/types';

export function AccountBadge({ member: m }: { member: MemberDto }) {
  if (m.status !== 'ACTIVE') return <Badge tone="urgent">Révoqué</Badge>;
  if (m.accountActivated) return <Badge tone="confirmed">Actif</Badge>;
  if (!m.email) return <Badge tone="neutral">Sans courriel</Badge>;
  return <Badge tone="pending">Activation en attente</Badge>;
}
