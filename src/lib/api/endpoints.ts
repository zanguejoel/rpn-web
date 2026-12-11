import { api } from './client';
import type {
  AuditLogDto,
  ParticipantsResponse,
  CreatedMemberDto,
  MemberBalanceDto,
  MemberDetailDto,
  FinanceSummaryDto,
  NoticeAudience,
  SettingsDto,
  EmailDto,
  InvitationDto,
  InvitationPreview,
  RemindResult,
  Role,
  CaseDetailDto,
  ContributionMethod,
  PresignedUpload,
  CaseListFilter,
  CaseSummaryDto,
  ContributionDto,
  ContributionStatus,
  MeSummaryDto,
  MemberDto,
  PageResponse,
  SessionResponse,
} from './types';

function query(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

/* Browser auth uses the cookie-backed /auth/session endpoints. The /auth/login family still
   exists for the mobile app, which stores both tokens in the OS keychain instead. */
export const authApi = {
  login: (email: string, password: string) =>
    api.post<SessionResponse>('/auth/session', { email, password }),
  register: (inviteToken: string, fullName: string, password: string) =>
    api.post<SessionResponse>('/auth/session/register', { inviteToken, fullName, password }),
  logout: () => api.delete<void>('/auth/session'),
  invitation: (token: string) => api.get<InvitationPreview>(`/auth/invitations/${encodeURIComponent(token)}`),
  /** Always 202, whether or not the address has an account: the answer must not reveal who is a member. */
  forgotPassword: (email: string) => api.post<void>('/auth/password/forgot', { email }),
  resetPassword: (token: string, password: string) => api.post<void>('/auth/password/reset', { token, password }),
};

export const meApi = {
  profile: () => api.get<MemberDto>('/me'),
  update: (fullName: string) => api.patch<MemberDto>('/me', { fullName }),
  summary: () => api.get<MeSummaryDto>('/me/summary'),
  contributions: (status?: ContributionStatus, page = 0) =>
    api.get<PageResponse<ContributionDto>>(`/me/contributions${query({ status, page })}`),
};

export const casesApi = {
  list: (filter: CaseListFilter, page = 0) =>
    api.get<PageResponse<CaseSummaryDto>>(
      `/cases${query({ status: filter === 'all' ? undefined : filter, page })}`,
    ),
  detail: (id: string) => api.get<CaseDetailDto>(`/cases/${id}`),
};

export const adminApi = {
  /**
   * Validation queue. NOTE: the endpoint is pending-only and takes no status
   * filter — it always returns PENDING, oldest first. Reviewing already-decided
   * contributions needs a backend change (§7.1 of the plan).
   */
  pendingContributions: (page = 0, size = 20) =>
    api.get<PageResponse<ContributionDto>>(`/admin/contributions${query({ page, size })}`),
  validate: (contributionId: string) =>
    api.post<ContributionDto>(`/contributions/${contributionId}/validate`),
  reject: (contributionId: string, reason: string) =>
    api.post<ContributionDto>(`/contributions/${contributionId}/reject`, { reason }),
  members: (page = 0, size = 50) =>
    api.get<PageResponse<MemberDto>>(`/admin/members${query({ page, size })}`),
  createMember: (input: { fullName: string; email: string | null; role: Role }) =>
    api.post<CreatedMemberDto>('/admin/members', input),
  /** email sets or corrects the address of an account never activated. */
  sendActivation: (memberId: string, email?: string) =>
    api.post<CreatedMemberDto>(`/admin/members/${memberId}/activation`, email ? { email } : {}),
  memberDetail: (memberId: string) => api.get<MemberDetailDto>(`/admin/members/${memberId}`),
  memberBalances: () => api.get<MemberBalanceDto[]>('/admin/members/balances'),
  /** Fields left out are unchanged. */
  updateMember: (memberId: string, input: { fullName?: string; email?: string; role?: Role }) =>
    api.patch<MemberDto>(`/admin/members/${memberId}`, input),
  deactivateMember: (memberId: string) => api.post<MemberDto>(`/admin/members/${memberId}/deactivate`),
  reactivateMember: (memberId: string) => api.post<MemberDto>(`/admin/members/${memberId}/reactivate`),
  participants: (caseId: string) => api.get<ParticipantsResponse>(`/cases/${caseId}/participants`),
  openCase: (input: OpenCaseInput) => api.post<CaseDetailDto>('/cases', input),
  closeCase: (caseId: string) => api.post<CaseDetailDto>(`/cases/${caseId}/close`),
  /** Money received outside the app. One key per save attempt: a double click must not count it twice. */
  recordPayment: (caseId: string, idempotencyKey: string, input: RecordPaymentInput) =>
    api.post<ContributionDto>(`/cases/${caseId}/payments`, input, { 'Idempotency-Key': idempotencyKey }),
  auditLog: (page = 0, size = 50) =>
    api.get<PageResponse<AuditLogDto>>(`/admin/audit-log${query({ page, size })}`),
  settings: () => api.get<SettingsDto>('/admin/settings'),
  /** Only the fields given change. */
  updateSettings: (input: { paymentInstructions?: string; urgencyWindowDays?: number }) =>
    api.patch<SettingsDto>('/admin/settings', input),
  /** null goes back to the association's default. */
  changeUrgency: (caseId: string, days: number | null) =>
    api.put<CaseDetailDto>(`/cases/${caseId}/urgency`, { days }),
  /** A notice about an open case. memberIds narrows the audience; note is added to the message. */
  notify: (caseId: string, input: { audience: NoticeAudience; memberIds?: string[]; note?: string }) =>
    api.post<RemindResult>(`/cases/${caseId}/notices`, input),
  finances: () => api.get<FinanceSummaryDto>('/admin/finances'),
  /** memberIds omitted: every late participant. */
  remind: (caseId: string, memberIds?: string[]) =>
    api.post<RemindResult>(`/cases/${caseId}/reminders`, memberIds ? { memberIds } : {}),
  invitations: () => api.get<InvitationDto[]>('/admin/invitations'),
  invite: (email: string, role: Role) => api.post<InvitationDto>('/admin/invitations', { email, role }),
  resendInvitation: (id: string) => api.post<InvitationDto>(`/admin/invitations/${id}/resend`),
  revokeInvitation: (id: string) => api.delete<InvitationDto>(`/admin/invitations/${id}`),
  emails: (page = 0, size = 30) => api.get<PageResponse<EmailDto>>(`/admin/emails${query({ page, size })}`),
  emailDelivery: () => api.get<{ realDelivery: boolean }>('/admin/emails/delivery'),
  proofUrl: (contributionId: string) =>
    api.get<{ url: string }>(`/contributions/${contributionId}/proof`),
};

export interface DeclareInput {
  amountCents: number;
  method: ContributionMethod;
  reference?: string | undefined;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
}

export const contributionsApi = {
  presign: (mimeType: string, sizeBytes: number) =>
    api.post<PresignedUpload>('/uploads/presign', { mimeType, sizeBytes }),
  /**
   * The key is generated once per user-initiated attempt and reused on retry, so a flaky network
   * can never turn one declaration into two.
   */
  declare: (caseId: string, idempotencyKey: string, input: DeclareInput) =>
    api.post<ContributionDto>(`/cases/${caseId}/contributions`, input, {
      'Idempotency-Key': idempotencyKey,
    }),
};

export interface OpenCaseInput {
  deceasedName: string;
  dateOfDeath: string;
  beneficiaryMemberId: string;
  contributionPerMemberCents: number;
  deadline: string;
  /** Omitted means every active member. */
  participantIds?: string[] | undefined;
  /** Omitted means the association's default. */
  urgencyWindowDays?: number | undefined;
}

export interface RecordPaymentInput {
  memberId: string;
  amountCents: number;
  method: ContributionMethod;
  reference?: string | undefined;
  /** YYYY-MM-DD; defaults to today on the server. */
  receivedOn?: string | undefined;
}
