/* Mirrors cm.cccn.rpn's DTOs (rpn-backend), and kept identical in shape to
   rpn-mobile/lib/api/types.ts so the two clients cannot drift apart quietly.
   Amounts are always integer cents. Dates are ISO strings exactly as Jackson
   emits them: LocalDate -> "YYYY-MM-DD", Instant -> full ISO-8601.

   Longer term these types should be generated from /v3/api-docs rather than
   hand-kept — see §8.3 of rpn-web-project-plan.md. */

export type Role = 'MEMBER' | 'TREASURER' | 'ADMIN';
export type CaseStatus = 'OPEN' | 'CLOSED';
export type ContributionStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED';
export type ContributionMethod = 'INTERAC' | 'TRANSFER' | 'CASH';

/** Roles allowed into /admin. MEMBER is deliberately absent. */
export const ADMIN_ROLES: readonly Role[] = ['TREASURER', 'ADMIN'];

export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export type MemberStatus = 'ACTIVE' | 'INACTIVE';

export interface MemberDto {
  id: string;
  rpnNumber: string;
  fullName: string;
  /** Null for a member added by hand without one: they cannot sign in. */
  email: string | null;
  role: Role;
  associationName: string;
  status: MemberStatus;
  /** False until a member added by hand sets their password. */
  accountActivated: boolean;
}

/** activationUrl is shown once, like an invitation link; null without an email. */
export interface MemberCaseDto {
  caseId: string;
  caseNumber: string;
  deceasedName: string;
  caseStatus: CaseStatus;
  deadline: string;
  /** False when they paid towards a case they were not listed on. */
  participant: boolean;
  contributionPerMemberCents: number;
  /** NONE when nothing was declared or recorded; otherwise the latest contribution's status. */
  status: ContributionStatus | 'NONE';
  contributionId: string | null;
  amountCents: number | null;
  method: ContributionMethod | null;
  declaredAt: string | null;
  validatedAt: string | null;
  recordedManually: boolean;
  rejectionReason: string | null;
  /** The per-member amount while the case is open and nothing is paid or pending; else 0. */
  owedCents: number;
}

export interface MemberDetailDto {
  member: MemberDto;
  createdAt: string;
  finances: {
    paidCents: number;
    pendingCents: number;
    owedCents: number;
    cases: number;
    paidCases: number;
    owedCases: number;
    items: MemberCaseDto[];
  };
}

/** What a member owes across open cases; members owing nothing are not listed. */
export interface MemberBalanceDto {
  memberId: string;
  owedCents: number;
  owedCases: number;
}

export interface CreatedMemberDto {
  member: MemberDto;
  activationUrl: string | null;
}

/** Mobile/JSON sign-in: both tokens in the body, stored in the OS keychain. */
export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  member: MemberDto;
}

/**
 * Browser sign-in. No refresh token by design — it travels in an httpOnly cookie the page cannot
 * read, so returning it here too would defeat the point.
 */
export interface SessionResponse {
  accessToken: string;
  member: MemberDto;
}

export interface MeSummaryDto {
  rpnNumber: string;
  activeCases: number;
  totalContributedCents: number;
  confirmedCents: number;
  pendingCents: number;
}

export interface ContributionDto {
  id: string;
  caseId: string;
  caseNumber: string;
  deceasedName: string;
  amountCents: number;
  method: ContributionMethod;
  status: ContributionStatus;
  declaredAt: string;
  validatedAt: string | null;
  rejectionReason: string | null;
  /** True when a treasurer recorded a payment received outside the app. */
  recordedManually: boolean;
}

export interface CaseSummaryDto {
  id: string;
  caseNumber: string;
  deceasedName: string;
  dateOfDeath: string;
  deadline: string;
  status: CaseStatus;
  urgent: boolean;
  contributionPerMemberCents: number;
  targetAmountCents: number;
  collectedAmountCents: number;
  progressPercent: number;
}

export interface CaseDetailDto extends CaseSummaryDto {
  beneficiaryMemberName: string;
  beneficiaryRpnNumber: string;
  myContribution: ContributionDto | null;
  /** Whether the signed-in member owes a contribution on this case. */
  iAmParticipant: boolean;
  /** Where members send their money; null until an admin sets it. */
  paymentInstructions: string | null;
  /** Days before the deadline that this case turns urgent. */
  urgencyWindowDays: number;
  /** False when that figure is simply the association's default. */
  customUrgencyWindow: boolean;
}

export type ParticipantStatus = 'NONE' | ContributionStatus;

export interface ParticipantDto {
  memberId: string;
  rpnNumber: string;
  fullName: string;
  email: string | null;
  /** False for someone who contributed without being on the list — shown so no money vanishes. */
  participant: boolean;
  status: ParticipantStatus;
  contributionId: string | null;
  amountCents: number | null;
  declaredAt: string | null;
  recordedManually: boolean;
  rejectionReason: string | null;
  /** Last reminder of any kind (automatic or "Relancer") sent for this case. */
  lastReminderAt: string | null;
  /** False when reminders cannot reach them: no email, or a revoked account. */
  reachable: boolean;
}

export interface ParticipantsResponse {
  participants: number;
  confirmed: number;
  pending: number;
  rejected: number;
  notDeclared: number;
  items: ParticipantDto[];
}

export type AuditAction =
  | 'CASE_OPENED'
  | 'CASE_CLOSED'
  | 'CASE_UPDATED'
  | 'CONTRIBUTION_VALIDATED'
  | 'CONTRIBUTION_REJECTED'
  | 'PAYMENT_RECORDED'
  | 'SETTINGS_UPDATED'
  | 'REMINDERS_SENT'
  | 'CASE_NOTICE_SENT'
  | 'MEMBER_CREATED'
  | 'MEMBER_ACTIVATION_SENT'
  | 'MEMBER_DEACTIVATED'
  | 'MEMBER_REACTIVATED'
  | 'MEMBER_UPDATED';

export interface AuditLogDto {
  id: string;
  createdAt: string;
  actorName: string | null;
  actorRpnNumber: string | null;
  action: AuditAction;
  entityType: string;
  entityId: string | null;
  detail: string | null;
}

export interface SettingsDto {
  associationName: string;
  paymentInstructions: string | null;
  /** Days before its deadline that an open case turns urgent, unless it has its own delay. */
  urgencyWindowDays: number;
}

export interface PresignedUpload {
  uploadUrl: string;
  storageKey: string;
}

/** Who a notice goes to: the unpaid (a payment reminder), every participant, or every active member. */
export type NoticeAudience = 'UNPAID' | 'PARTICIPANTS' | 'ALL_MEMBERS';

export interface CaseFinanceDto {
  id: string;
  caseNumber: string;
  deceasedName: string;
  status: CaseStatus;
  deadline: string;
  urgent: boolean;
  participants: number;
  contributionPerMemberCents: number;
  targetCents: number;
  /** Confirmed payments only. */
  collectedCents: number;
  /** Declared, awaiting a treasurer's validation; always 0 on a closed case. */
  pendingCents: number;
  /** Target less collected and pending; on a closed case, the shortfall it ended with. */
  outstandingCents: number;
  confirmedCount: number;
  pendingCount: number;
  progressPercent: number;
}

export interface FinanceSummaryDto {
  totals: {
    openCases: number;
    closedCases: number;
    targetCents: number;
    collectedCents: number;
    pendingCents: number;
    outstandingOpenCents: number;
    shortfallClosedCents: number;
    collectionRatePercent: number;
  };
  cases: CaseFinanceDto[];
}

export type CaseListFilter = 'all' | 'active' | 'urgent' | 'closed';

/** Outcome of "Relancer". throttled: reminded under 24 h ago; notLate: already paid or awaiting validation. */
export interface RemindResult {
  sent: number;
  throttled: number;
  notLate: number;
  /** Late, but without an email or with a revoked account. */
  unreachable: number;
}

export type InvitationStatus = 'PENDING' | 'USED' | 'EXPIRED' | 'REVOKED';

export interface InvitationDto {
  id: string;
  email: string;
  role: Role;
  status: InvitationStatus;
  createdAt: string;
  expiresAt: string;
  invitedByName: string | null;
  /** Only on create and resend: the link is a credential, so listings never carry it. */
  inviteUrl: string | null;
}

/** Public read of an invitation link, before the invitee has an account. */
export interface InvitationPreview {
  email: string;
  associationName: string;
  role: Role;
  usable: boolean;
  status: InvitationStatus;
}

export type EmailKind =
  | 'CASE_ANNOUNCEMENT'
  | 'DEADLINE_REMINDER'
  | 'MANUAL_REMINDER'
  | 'CASE_NOTICE'
  | 'PROOF_REJECTED'
  | 'INVITATION'
  | 'PASSWORD_RESET'
  | 'ACCOUNT_ACTIVATION';

export type EmailStatus = 'PENDING' | 'SENT' | 'FAILED';

export interface EmailDto {
  id: string;
  createdAt: string;
  kind: EmailKind;
  toEmail: string;
  subject: string;
  body: string;
  status: EmailStatus;
  attempts: number;
  lastError: string | null;
  sentAt: string | null;
}
