export const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';

export type Join = {
  session_id?: string | null;
  room: string;
  token: string;
  url: string;
  guest_token?: string | null;
  product_name?: string | null;
};

export type MeetingStatus = {
  sessionId: string;
  roomName: string;
  productName?: string;
  status: string;
  endedBy?: string | null;
  reason?: string | null;
  endedAt?: string | null;
  activeSpecialistCount?: number;
  pendingSpecialistCount?: number;
  maxSpecialists?: number;
  maxParticipants?: number;
};

export type AvailableProduct = {
  id: string;
  name: string;
  slug: string;
  description: string;
  thumbnailUrl: string;
  category: string;
  crawl_status: string;
};

export type AvailableProductsResponse = {
  data: AvailableProduct[];
  total: number;
  page: number;
  limit: number;
  categories: string[];
};

export type Account = {
  id: string;
  email: string;
  full_name: string;
  role: 'ADMIN' | 'TEAMMATE' | 'SUPPORT_PERSON';
  department?: string | null;
  designation?: string | null;
  contact_number?: string | null;
  account_status?: 'ACTIVE' | 'INACTIVE';
  specialty: string | null;
  availability_status: 'AVAILABLE' | 'BUSY' | 'AWAY' | 'OFFLINE';
  effective_availability?: string;
  in_active_call?: boolean;
  calendar_blocking_live_calls?: boolean;
};

const TOKEN_KEY = 'mm-auth';

export function authToken(): string {
  return typeof window === 'undefined' ? '' : localStorage.getItem(TOKEN_KEY) || '';
}

export function saveAuth(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
}

async function api(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  if (!headers.has('content-type') && options.body) headers.set('content-type', 'application/json');
  const token = authToken();
  if (token) headers.set('authorization', `Bearer ${token}`);
  const r = await fetch(`${BACKEND}${path}`, { ...options, headers });
  if (!r.ok) throw new Error(await errorText(r));
  return r.json();
}

async function errorText(r: Response): Promise<string> {
  const text = await r.text();
  try {
    const body = JSON.parse(text);
    if (typeof body.detail === 'string') return body.detail;
    if (Array.isArray(body.detail)) {
      return body.detail.map((item: { msg?: string }) => item.msg).filter(Boolean).join(', ') || text;
    }
  } catch {
    return text;
  }
  return text;
}

export function currentAccount(): Promise<Account> {
  return api('/api/me');
}

export function loginAccount(email: string, password: string): Promise<{ token: string; user: Account }> {
  return api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
}

export function publicProducts(): Promise<{ slug: string; name: string; crawl_status: string }[]> {
  return api('/api/products/public');
}

export function availableProducts(params?: {
  search?: string;
  category?: string;
  page?: number;
  limit?: number;
}): Promise<AvailableProductsResponse> {
  const q = new URLSearchParams();
  if (params?.search?.trim()) q.set('search', params.search.trim());
  if (params?.category?.trim()) q.set('category', params.category.trim());
  if (params?.page) q.set('page', String(params.page));
  if (params?.limit) q.set('limit', String(params.limit));
  const suffix = q.toString() ? `?${q}` : '';
  return api(`/api/products/available${suffix}`);
}

export function adminProducts() {
  return api('/api/products');
}

export function createProduct(body: {
  name: string; slug: string; target_url: string; demo_username?: string; demo_password?: string; escalation_rules?: object;
}) {
  return api('/api/products', { method: 'POST', body: JSON.stringify(body) });
}

export function adminTeam(): Promise<Account[]> {
  return api('/api/team');
}

export function createTeammate(body: { email: string; password: string; full_name: string; specialty: string }) {
  return api('/api/team', { method: 'POST', body: JSON.stringify(body) });
}

export function setAvailability(availability_status: Account['availability_status']): Promise<Account> {
  return api('/api/team/me/availability', { method: 'PATCH', body: JSON.stringify({ availability_status }) });
}

export function myEscalations() {
  return api('/api/escalations/mine');
}

export function respondEscalation(id: string, decision: 'ACCEPTED' | 'DECLINED') {
  return api(`/api/escalations/${id}/respond`, { method: 'POST', body: JSON.stringify({ decision }) });
}

export function adminSessions() {
  return api('/api/sessions');
}

export function adminAnalytics() {
  return api('/api/analytics');
}

export async function startDemo(body: {
  name: string;
  email: string;
  company: string;
  interest: string;
  product_id?: string;
  product_slug?: string;
  product_url?: string;
  product_username?: string;
  product_password?: string;
}): Promise<Join> {
  const r = await fetch(`${BACKEND}/api/session`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(await errorText(r));
  return r.json();
}

export async function joinToken(room: string, role: string, name: string): Promise<Join> {
  const q = new URLSearchParams({ room, role, name });
  const r = await fetch(`${BACKEND}/api/token?${q}`);
  if (!r.ok) throw new Error(await errorText(r));
  return r.json();
}

export async function endDemoSession(
  sessionId: string,
  guestToken: string,
  reason = 'CUSTOMER_ENDED',
): Promise<MeetingStatus & { ok: boolean; alreadyEnded?: boolean }> {
  const r = await fetch(`${BACKEND}/api/session/${encodeURIComponent(sessionId)}/end`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-guest-token': guestToken,
    },
    body: JSON.stringify({ guest_token: guestToken, reason }),
  });
  if (!r.ok) throw new Error(await errorText(r));
  return r.json();
}

export async function sessionStatus(sessionId: string, guestToken: string): Promise<MeetingStatus> {
  const q = new URLSearchParams({ guest_token: guestToken });
  const r = await fetch(`${BACKEND}/api/session/${encodeURIComponent(sessionId)}/status?${q}`, {
    headers: { 'x-guest-token': guestToken },
  });
  if (!r.ok) throw new Error(await errorText(r));
  return r.json();
}

export const DEPARTMENTS = ['Sales', 'Account Manager', 'Business Analyst', 'Pre-sales', 'Product', 'Technical Support'] as const;

export type SupportPerson = {
  id: string;
  full_name: string;
  email: string;
  role: 'SUPPORT_PERSON';
  department: string | null;
  designation: string | null;
  contact_number: string | null;
  account_status: 'ACTIVE' | 'INACTIVE';
  assignment_id?: string;
  assignment_status?: 'ACTIVE' | 'INACTIVE';
  assigned_at?: string | null;
  removed_at?: string | null;
};

export type ProductUrl = {
  id: string;
  name: string;
  url: string;
  slug: string;
  description: string;
  thumbnail_url?: string;
  category?: string;
  status: 'ACTIVE' | 'INACTIVE';
  has_credentials: boolean;
  login_type: 'NONE' | 'EMAIL_PASSWORD' | 'USERNAME_PASSWORD' | 'SSO';
  login_email: string;
  demo_username: string;
  assigned_support_count: number;
  support_persons: SupportPerson[];
  created_at: string | null;
  updated_at: string | null;
};

export type Dashboard = {
  total_urls: number;
  active_urls: number;
  active_support_persons: number;
  active_assignments: number;
  recent_audit: { id: string; action: string; actor_name: string; detail: Record<string, string>; created_at: string | null }[];
};

export function supportLogin(email: string, password: string): Promise<{ token: string; user: Account }> {
  return api('/api/auth/support/login', { method: 'POST', body: JSON.stringify({ email, password }) });
}

export type SupportDashboard = {
  profile: Account & { initials: string };
  effective_availability?: string;
  in_active_call?: boolean;
  calendar_blocking_live_calls?: boolean;
  total_assigned_products: number;
  todays_meetings: number;
  pending_requests: number;
  completed_sessions: number;
};

export type AssignedProduct = {
  assignment_id: string;
  assignment_status: string;
  product_id: string;
  name: string;
  url: string;
  description: string;
  status: string;
};

export type HandoffRequest = {
  id: string;
  room_name: string;
  prospect_name: string;
  trigger_reason: string;
  prospect_question: string;
  status: string;
  pinged_at: string | null;
  expires_at?: string | null;
  left_at?: string | null;
  meeting_status?: string | null;
};

export type IncomingCallPayload = {
  invitation_id: string;
  escalation_id: string;
  session_id: string;
  room_name: string;
  caller_identity: string;
  invitation_kind?: 'AI_HANDOFF' | 'SPECIALIST_INVITE' | string;
  invited_by_user_id?: string;
  invited_by_name?: string;
  product_id: string;
  product_name: string;
  customer_name: string;
  reason: string;
  question: string;
  received_at: string | null;
  expires_at: string | null;
  timeout_seconds: number;
  status: string;
  teammate_id?: string;
  teammate_name?: string;
};

export type EligibleSpecialist = {
  id: string;
  full_name: string;
  initials: string;
  department: string;
  designation: string;
  expertise: string;
  availability_status: 'AVAILABLE' | 'BUSY' | 'AWAY' | 'OFFLINE' | string;
  effective_availability: 'AVAILABLE' | 'BUSY' | 'AWAY' | 'OFFLINE' | string;
  product_assigned: boolean;
  product_name: string;
  in_this_meeting: boolean;
  pending_in_this_meeting: boolean;
  can_invite: boolean;
  unavailable_reason: string | null;
};

export type MeetingInvitationItem = IncomingCallPayload & {
  department?: string;
  expertise?: string;
  joined_at?: string | null;
  left_at?: string | null;
  responded_at?: string | null;
  is_expired?: boolean;
};

export type EligibleSpecialistsResponse = {
  meeting_id: string;
  room_name: string;
  product_name: string;
  active_specialist_count: number;
  pending_invitation_count: number;
  max_specialists: number;
  max_participants: number;
  remaining_slots: number;
  departments: string[];
  specialists: EligibleSpecialist[];
  invitations: MeetingInvitationItem[];
};

export type AcceptCallResult = {
  invitation_id: string;
  room_name: string;
  token: string;
  livekit_url: string;
  role: 'teammate';
  name: string;
  status: 'ACCEPTED';
  invitation?: IncomingCallPayload;
};

export type SupportMeeting = {
  id: string;
  room_name: string;
  product_name: string;
  customer_name: string;
  status: string;
  started_at: string | null;
  ended_at: string | null;
};

export type TranscriptMessage = {
  id: string;
  speaker_type: 'CUSTOMER' | 'AI' | 'SUPPORT_PERSON' | 'SYSTEM';
  speaker_name: string;
  content: string;
  created_at: string | null;
};

export type Transcript = {
  meeting_id: string;
  room_name: string;
  product_name: string;
  customer_name: string;
  status: string;
  started_at: string | null;
  ended_at: string | null;
  support_person: string;
  participants?: {
    support_person_id: string;
    name: string;
    department?: string | null;
    expertise?: string | null;
    joined_at?: string | null;
    left_at?: string | null;
    duration_seconds?: number | null;
    invitation_status?: string;
    invited_by?: string | null;
    invitation_reason?: string | null;
  }[];
  total_messages: number;
  messages: TranscriptMessage[];
};

export function supportDashboard(): Promise<SupportDashboard> {
  return api('/api/support/dashboard');
}

export function supportProfile(): Promise<Account & { initials: string }> {
  return api('/api/support/profile');
}

export function setSupportAvailability(availability_status: Account['availability_status']) {
  return api('/api/support/availability', { method: 'PATCH', body: JSON.stringify({ availability_status }) });
}

export function supportProducts(): Promise<AssignedProduct[]> {
  return api('/api/support/products');
}

export function supportRequests(): Promise<HandoffRequest[]> {
  return api('/api/support/handoff-requests');
}

export function activeSupportCall(): Promise<{ active_call: IncomingCallPayload | null }> {
  return api('/api/support/handoff-requests/active');
}

export function supportCallDetail(id: string): Promise<IncomingCallPayload> {
  return api(`/api/support/handoff-requests/${id}`);
}

export function acceptHandoff(id: string): Promise<AcceptCallResult> {
  return api(`/api/support/handoff-requests/${id}/accept`, { method: 'POST' });
}

export function declineHandoff(id: string): Promise<{ invitation: IncomingCallPayload; next_invitation_id?: string | null }> {
  return api(`/api/support/handoff-requests/${id}/decline`, { method: 'POST' });
}

export function supportVapidKey(): Promise<{ public_key: string }> {
  return api('/api/support/push/vapid-key');
}

export function savePushSubscription(sub: { endpoint: string; keys: { p256dh: string; auth: string }; user_agent?: string }) {
  return api('/api/support/push/subscribe', { method: 'POST', body: JSON.stringify(sub) });
}

export function removePushSubscription(endpoint: string) {
  return api('/api/support/push/subscribe', { method: 'DELETE', body: JSON.stringify({ endpoint }) });
}

export function supportMeetings(): Promise<SupportMeeting[]> {
  return api('/api/support/meetings');
}

export function supportTranscript(meetingId: string): Promise<Transcript> {
  return api(`/api/support/meetings/${meetingId}/transcript`);
}

export function supportRoomStatus(roomName: string): Promise<MeetingStatus> {
  return api(`/api/support/meetings/room/${encodeURIComponent(roomName)}/status`);
}

export function eligibleSpecialists(
  meetingId: string,
  params?: { search?: string; department?: string; expertise?: string },
): Promise<EligibleSpecialistsResponse> {
  const q = new URLSearchParams();
  if (params?.search?.trim()) q.set('search', params.search.trim());
  if (params?.department?.trim()) q.set('department', params.department.trim());
  if (params?.expertise?.trim()) q.set('expertise', params.expertise.trim());
  const suffix = q.toString() ? `?${q}` : '';
  return api(`/api/support/meetings/${encodeURIComponent(meetingId)}/eligible-specialists${suffix}`);
}

export function meetingSpecialists(meetingId: string): Promise<{
  meeting_id: string;
  room_name: string;
  meeting_status: string;
  active_specialist_count: number;
  pending_invitation_count: number;
  max_specialists: number;
  max_participants: number;
  remaining_slots: number;
  invitations: MeetingInvitationItem[];
}> {
  return api(`/api/support/meetings/${encodeURIComponent(meetingId)}/specialists`);
}

export function inviteSpecialist(
  meetingId: string,
  support_person_id: string,
  reason = '',
): Promise<{
  invitation_id: string;
  session_id: string;
  room_name: string;
  target_user_id: string;
  target_name: string;
  invited_by_user_id: string;
  invited_by_name: string;
  invitation: IncomingCallPayload;
}> {
  return api(`/api/support/meetings/${encodeURIComponent(meetingId)}/invite-specialist`, {
    method: 'POST',
    body: JSON.stringify({ support_person_id, reason }),
  });
}

export function cancelSpecialistInvitation(
  meetingId: string,
  invitationId: string,
  reason = 'Invitation cancelled by support specialist',
): Promise<{
  already_cancelled: boolean;
  invitation_id: string;
  status: string;
}> {
  return api(
    `/api/support/meetings/${encodeURIComponent(meetingId)}/invitations/${encodeURIComponent(invitationId)}/cancel`,
    {
      method: 'POST',
      body: JSON.stringify({ reason }),
    },
  );
}

export function leaveSupportMeetingByRoom(roomName: string): Promise<{ ok: boolean; status: string }> {
  return api(`/api/support/meetings/room/${encodeURIComponent(roomName)}/leave`, { method: 'POST' });
}

export function adminLogin(email: string, password: string): Promise<{ token: string; user: Account }> {
  return api('/api/auth/admin/login', { method: 'POST', body: JSON.stringify({ email, password }) });
}

export function adminDashboard(): Promise<Dashboard> {
  return api('/api/admin/dashboard');
}

export function supportPersons(search = '', status = ''): Promise<SupportPerson[]> {
  const q = new URLSearchParams();
  if (search) q.set('search', search);
  if (status) q.set('status', status);
  const suffix = q.toString() ? `?${q}` : '';
  return api(`/api/admin/support-persons${suffix}`);
}

export function createSupportPerson(body: {
  full_name: string; email: string; password: string; department: string;
  designation?: string; contact_number?: string; status?: 'ACTIVE' | 'INACTIVE';
}): Promise<SupportPerson> {
  return api('/api/admin/support-persons', { method: 'POST', body: JSON.stringify(body) });
}

export function updateSupportPerson(id: string, body: Partial<{
  full_name: string; email: string; password: string; department: string; designation: string; contact_number: string;
}>): Promise<SupportPerson> {
  return api(`/api/admin/support-persons/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
}

export function setSupportStatus(id: string, status: 'ACTIVE' | 'INACTIVE'): Promise<SupportPerson> {
  return api(`/api/admin/support-persons/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
}

export function onboardedProducts(): Promise<ProductUrl[]> {
  return api('/api/admin/products');
}

export function onboardedProduct(id: string): Promise<ProductUrl> {
  return api(`/api/admin/products/${id}`);
}

export function onboardProduct(body: {
  name: string; url: string; description?: string; thumbnail_url?: string; category?: string; status?: 'ACTIVE' | 'INACTIVE';
  support_person_ids?: string[]; login_type?: string; login_email?: string; demo_password?: string;
}): Promise<ProductUrl> {
  return api('/api/admin/products', { method: 'POST', body: JSON.stringify(body) });
}

export function updateOnboardedProduct(id: string, body: Partial<{
  name: string; url: string; description: string; thumbnail_url: string; category: string; status: 'ACTIVE' | 'INACTIVE';
  login_type: string; login_email: string; demo_password: string;
}>): Promise<ProductUrl> {
  return api(`/api/admin/products/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
}

export function setProductStatus(id: string, status: 'ACTIVE' | 'INACTIVE'): Promise<ProductUrl> {
  return api(`/api/admin/products/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
}

export function assignSupport(productId: string, support_person_ids: string[]): Promise<ProductUrl> {
  return api(`/api/admin/products/${productId}/support-persons`, {
    method: 'POST', body: JSON.stringify({ support_person_ids }),
  });
}

export function removeSupport(productId: string, personId: string): Promise<ProductUrl> {
  return api(`/api/admin/products/${productId}/support-persons/${personId}`, { method: 'DELETE' });
}

export type ReportStatus = 'PENDING' | 'GENERATING' | 'COMPLETED' | 'FAILED';

export type MeetingScreenshotItem = {
  id: string;
  session_id: string;
  product_id: string;
  page_title: string;
  page_url: string;
  feature_name: string | null;
  description: string;
  captured_at: string | null;
  transcript_seq: number | null;
  captured_by: 'AI_AGENT' | 'SUPPORT_PERSON' | string;
  category: string;
  file_size: number | null;
  mime_type: string;
  image_url: string;
};

export type ReportCommMessage = {
  seq: number;
  speaker_name: string;
  speaker_role: 'CUSTOMER' | 'AI_AGENT' | 'SUPPORT_PERSON' | string;
  text: string;
  timestamp?: string | null;
};

export type MeetingTimelineEvent = {
  event: string;
  label: string;
  timestamp: string | null;
};

export type CustomerFeedbackSubmission = {
  id?: string;
  meeting_id?: string;
  status: 'SUBMITTED' | 'SKIPPED' | 'NOT_SUBMITTED' | string;
  overall_rating: number | null;
  demo_usefulness_rating: number | null;
  ai_experience_rating: number | null;
  support_experience_rating: number | null;
  liked_about_demo: string | null;
  improvement_suggestions: string | null;
  additional_comments: string | null;
  support_participated: boolean;
  submitted_at: string | null;
  skipped_at: string | null;
};

export type FeedbackContext = {
  meeting_id: string;
  room_name: string;
  product_name: string;
  customer_name: string;
  meeting_status: string;
  can_submit: boolean;
  support_participated: boolean;
  support_person_name: string | null;
  feedback: CustomerFeedbackSubmission;
};

export type SupportParticipantReportItem = {
  support_person_id: string;
  name: string;
  role: string;
  department?: string | null;
  designation?: string | null;
  expertise?: string | null;
  joined_at?: string | null;
  left_at?: string | null;
  duration?: string;
  duration_seconds?: number;
  invitation_status?: string;
  invitation_kind?: string;
  invited_by?: string | null;
  invitation_reason?: string | null;
  contribution?: string;
  question_resolved?: string;
  message_count?: number;
  conversation_refs?: number[];
};

export type StructuredMeetingReport = {
  meeting_overview: {
    meeting_id: string;
    room_name: string;
    product_id: string;
    product_name: string;
    customer_name: string;
    customer_email: string;
    meeting_date: string;
    meeting_start_time: string | null;
    meeting_end_time: string | null;
    meeting_duration: string;
    duration_seconds: number;
    support_person_name: string | null;
    support_persons?: SupportParticipantReportItem[];
    support_participated: boolean;
    report_generation_date: string;
    meeting_status: string;
  };
  executive_summary: {
    why_customer_joined: string;
    main_topics_discussed: string[];
    product_features_demonstrated: string[];
    important_customer_questions: string[];
    main_explanations_provided: string[];
    overall_outcome: string;
    not_discussed: string[];
  };
  chronological_communication: ReportCommMessage[];
  meeting_timeline?: MeetingTimelineEvent[];
  customer_requirements: {
    description: string;
    related_feature: string;
    stated_priority: string;
    conversation_refs: number[];
  }[];
  product_features_demonstrated: {
    feature_name: string;
    what_was_demonstrated: string;
    related_question: string;
    screenshot_refs: string[];
    conversation_refs: number[];
  }[];
  questions_and_answers: {
    customer_question: string;
    answer_provided: string;
    answered_by: string;
    resolution_status: string;
    conversation_refs: number[];
  }[];
  support_person_communication: {
    support_person_name: string;
    reason_for_assistance: string;
    explanation_provided: string;
    follow_up_clarifications: string;
    question_resolved: string;
    conversation_refs: number[];
  } | null;
  support_participants?: SupportParticipantReportItem[];
  unanswered_questions: {
    question: string;
    context: string;
    reason_unresolved: string;
    suggested_followup_action: string;
    conversation_refs: number[];
  }[];
  customer_feedback: {
    positive_feedback: string[];
    concerns: string[];
    objections: string[];
    feature_requests: string[];
    complaints: string[];
    summary_note: string;
  };
  customer_feedback_submission?: CustomerFeedbackSubmission;
  follow_up_actions: {
    action_description: string;
    related_item: string;
    responsible_team: string;
    priority: string;
    status: string;
    assigned_owner?: string | null;
  }[];
  demonstration_screenshots: MeetingScreenshotItem[];
};

export type MeetingReportListItem = {
  meeting_id: string;
  room_name: string;
  product_id: string;
  product_name: string;
  customer_name: string;
  customer_email: string | null;
  meeting_date: string;
  started_at: string | null;
  ended_at: string | null;
  duration: string;
  meeting_status: string;
  support_person_id: string | null;
  support_person_name: string | null;
  support_participants?: SupportParticipantReportItem[];
  report_id: string | null;
  report_status: ReportStatus;
  pdf_status: 'PENDING' | 'COMPLETED' | 'FAILED' | string;
  pdf_available: boolean;
  pdf_file_name: string | null;
  pdf_file_size: number | null;
  generated_at: string | null;
  error_message: string | null;
  feedback_status?: 'SUBMITTED' | 'SKIPPED' | 'NOT_SUBMITTED' | string;
  screenshot_count: number;
  message_count: number;
};

export type MeetingReportDetail = {
  id: string | null;
  meeting_id: string;
  room_name: string;
  product_id: string;
  product_name: string;
  customer_name: string;
  customer_email: string | null;
  support_person_name: string | null;
  support_participants?: SupportParticipantReportItem[];
  started_at: string | null;
  ended_at: string | null;
  duration: string;
  meeting_status: string;
  status: ReportStatus;
  pdf_status: 'PENDING' | 'COMPLETED' | 'FAILED' | string;
  pdf_available: boolean;
  pdf_file_name: string | null;
  pdf_file_size: number | null;
  pdf_generated_at: string | null;
  generated_at: string | null;
  summary: string | null;
  report_data: StructuredMeetingReport | null;
  error_message: string | null;
  generation_attempts: number;
  model_provider: string | null;
  model_name: string | null;
  customer_feedback?: CustomerFeedbackSubmission;
  meeting_timeline?: MeetingTimelineEvent[];
  screenshots: MeetingScreenshotItem[];
  transcript: ReportCommMessage[];
};

/** 'admin' uses the admin endpoints; 'team' uses the read-only teammate endpoints (contacts masked). */
export type ReportScope = 'admin' | 'team';
const reportBase = (scope: ReportScope) => (scope === 'team' ? '/api/team' : '/api/admin');

export function teamReportFilters(): Promise<{ products: { id: string; name: string }[]; support_persons: { id: string; full_name: string }[] }> {
  return api('/api/team/report-filters');
}

export function adminReports(params?: {
  search?: string;
  product?: string;
  customer?: string;
  status?: string;
  support_person?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  limit?: number;
}, scope: ReportScope = 'admin'): Promise<{ data: MeetingReportListItem[]; total: number; page: number; limit: number; pages: number }> {
  const q = new URLSearchParams();
  if (params?.search?.trim()) q.set('search', params.search.trim());
  if (params?.product?.trim()) q.set('product', params.product.trim());
  if (params?.customer?.trim()) q.set('customer', params.customer.trim());
  if (params?.status?.trim()) q.set('status', params.status.trim());
  if (params?.support_person?.trim()) q.set('support_person', params.support_person.trim());
  if (params?.date_from?.trim()) q.set('date_from', params.date_from.trim());
  if (params?.date_to?.trim()) q.set('date_to', params.date_to.trim());
  if (params?.page) q.set('page', String(params.page));
  if (params?.limit) q.set('limit', String(params.limit));
  const suffix = q.toString() ? `?${q}` : '';
  return api(`${reportBase(scope)}/reports${suffix}`);
}

export function adminReportDetail(meetingId: string, scope: ReportScope = 'admin'): Promise<MeetingReportDetail> {
  return api(`${reportBase(scope)}/meetings/${encodeURIComponent(meetingId)}/report`);
}

export function adminMeetingTranscript(meetingId: string, scope: ReportScope = 'admin'): Promise<{
  meeting_id: string;
  room_name: string;
  product_name: string;
  customer_name: string;
  support_person_name: string | null;
  meeting_status: string;
  started_at: string | null;
  ended_at: string | null;
  messages: ReportCommMessage[];
}> {
  return api(`${reportBase(scope)}/meetings/${encodeURIComponent(meetingId)}/transcript`);
}

export function retryMeetingReport(meetingId: string): Promise<MeetingReportDetail> {
  return api(`/api/admin/meetings/${encodeURIComponent(meetingId)}/report/retry`, { method: 'POST' });
}

export function retryMeetingPdf(meetingId: string): Promise<MeetingReportDetail> {
  return api(`/api/admin/meetings/${encodeURIComponent(meetingId)}/report/pdf/retry`, { method: 'POST' });
}

export async function fetchAuthorizedBlob(path: string): Promise<Blob> {
  const token = authToken();
  const r = await fetch(`${BACKEND}${path}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  if (!r.ok) throw new Error(await errorText(r));
  return r.blob();
}

export async function downloadMeetingPdf(meetingId: string, preferredName?: string | null, scope: ReportScope = 'admin'): Promise<void> {
  const blob = await fetchAuthorizedBlob(`${reportBase(scope)}/meetings/${encodeURIComponent(meetingId)}/report/pdf`);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = preferredName || `metamate-report-${meetingId}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function getSessionFeedback(sessionId: string, guestToken: string): Promise<FeedbackContext> {
  const q = new URLSearchParams({ guest_token: guestToken });
  const r = await fetch(`${BACKEND}/api/session/${encodeURIComponent(sessionId)}/feedback?${q}`, {
    headers: { 'x-guest-token': guestToken },
  });
  if (!r.ok) throw new Error(await errorText(r));
  return r.json();
}

export async function submitSessionFeedback(
  sessionId: string,
  guestToken: string,
  payload: {
    overall_rating?: number | null;
    demo_usefulness_rating?: number | null;
    ai_experience_rating?: number | null;
    support_experience_rating?: number | null;
    liked_about_demo?: string | null;
    improvement_suggestions?: string | null;
    additional_comments?: string | null;
  },
): Promise<{ ok: boolean; already_submitted: boolean; feedback: CustomerFeedbackSubmission }> {
  const r = await fetch(`${BACKEND}/api/session/${encodeURIComponent(sessionId)}/feedback`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-guest-token': guestToken,
    },
    body: JSON.stringify({ guest_token: guestToken, ...payload }),
  });
  if (!r.ok) throw new Error(await errorText(r));
  return r.json();
}

export async function skipSessionFeedback(
  sessionId: string,
  guestToken: string,
): Promise<{ ok: boolean; already_recorded: boolean; feedback: CustomerFeedbackSubmission }> {
  const r = await fetch(`${BACKEND}/api/session/${encodeURIComponent(sessionId)}/feedback/skip`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-guest-token': guestToken,
    },
    body: JSON.stringify({ guest_token: guestToken }),
  });
  if (!r.ok) throw new Error(await errorText(r));
  return r.json();
}

// ---------------- Demo Scheduling, Passwordless Access & Admin Scheduling ----------------

export type BookingStatusType =
  | 'PENDING'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'RESCHEDULED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'NO_SHOW'
  | 'FAILED';

export type EmailDeliveryStatusType = 'PENDING' | 'SENT' | 'FAILED';

export type ServiceAvailabilityStatus = {
  available: boolean;
  reason: string;
  active_sessions: number;
  max_concurrent_demos: number;
};

export type SchedulingDateItem = {
  date: string;
  available: boolean;
  slot_count: number;
};

export type SchedulingDatesResponse = {
  timezone: string;
  demo_duration_minutes: number;
  min_advance_minutes: number;
  max_advance_days: number;
  working_days: number[];
  holidays: string[];
  dates: SchedulingDateItem[];
};

export type SchedulingSlotItem = {
  start_at: string;
  end_at: string;
  local_start: string;
  local_end: string;
  label: string;
  duration_minutes: number;
  remaining_capacity: number;
};

export type SchedulingSlotsResponse = {
  date: string;
  timezone: string;
  demo_duration_minutes: number;
  buffer_minutes: number;
  min_advance_minutes: number;
  max_advance_days: number;
  slots: SchedulingSlotItem[];
};

export type PublicBookingSummary = {
  booking_ref: string;
  customer_name: string;
  company_name: string | null;
  product_id: string | null;
  product_name: string;
  custom_product_url: string | null;
  scheduled_start_at: string;
  scheduled_end_at: string;
  customer_timezone: string;
  duration_minutes: number;
  status: BookingStatusType;
  email_status: EmailDeliveryStatusType;
  created_at: string | null;
};

export type CreatedBookingResponse = PublicBookingSummary & {
  access_token: string;
  join_path: string;
  reschedule_path: string;
  cancel_path: string;
};

export type BookingAccessValidation = PublicBookingSummary & {
  join_state: 'TOO_EARLY' | 'READY' | 'IN_PROGRESS' | 'CANCELLED' | 'COMPLETED' | 'EXPIRED';
  can_join: boolean;
  can_reschedule: boolean;
  can_cancel: boolean;
  seconds_until_join_window: number;
  join_opens_at?: string;
  early_join_minutes: number;
  message: string;
};

export type ActivatedScheduledDemo = Join & {
  product_name: string;
  booking_ref: string;
  already_active: boolean;
};

export type SchedulingConfigData = {
  id: string;
  working_days: number[];
  work_start_time: string;
  work_end_time: string;
  timezone: string;
  demo_duration_minutes: number;
  buffer_minutes: number;
  min_advance_minutes: number;
  max_advance_days: number;
  max_concurrent_demos: number;
  early_join_minutes: number;
  late_join_grace_minutes: number;
  holidays: string[];
  reminder_24h_enabled: boolean;
  reminder_10m_enabled: boolean;
  updated_at: string | null;
};

export type SchedulingBlockItem = {
  id: string;
  title: string;
  block_date: string | null;
  start_at: string | null;
  end_at: string | null;
  is_all_day: boolean;
  created_at: string | null;
};

export type AdminBookingItem = PublicBookingSummary & {
  id: string;
  customer_email: string;
  phone_number: string | null;
  requirements: string | null;
  email_error: string | null;
  email_sent_at: string | null;
  email_attempts: number;
  reminder_24h_sent_at: string | null;
  reminder_10m_sent_at: string | null;
  reminder_last_error: string | null;
  demo_session_id: string | null;
  activated_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  reschedule_history: { from_start: string; to_start: string; at: string; by: string }[];
  already_sent?: boolean;
};

export type AdminBookingOverview = {
  total: number;
  upcoming: number;
  in_progress: number;
  completed: number;
  cancelled: number;
  no_show: number;
};

export async function schedulingServiceStatus(): Promise<ServiceAvailabilityStatus> {
  const r = await fetch(`${BACKEND}/api/scheduling/service-status`, { cache: 'no-store' });
  if (!r.ok) throw new Error(await errorText(r));
  return r.json();
}

export async function schedulingDates(timezone: string): Promise<SchedulingDatesResponse> {
  const q = new URLSearchParams({ timezone });
  const r = await fetch(`${BACKEND}/api/scheduling/dates?${q}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(await errorText(r));
  return r.json();
}

export async function schedulingSlots(date: string, timezone: string): Promise<SchedulingSlotsResponse> {
  const q = new URLSearchParams({ date, timezone });
  const r = await fetch(`${BACKEND}/api/scheduling/slots?${q}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(await errorText(r));
  return r.json();
}

export async function createDemoBooking(payload: {
  customer_name: string;
  customer_email: string;
  customer_timezone: string;
  scheduled_start_at: string;
  product_id?: string | null;
  custom_product_url?: string | null;
  company_name?: string | null;
  phone_number?: string | null;
  requirements?: string | null;
  idempotency_key?: string | null;
}): Promise<CreatedBookingResponse> {
  const r = await fetch(`${BACKEND}/api/scheduling/bookings`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!r.ok) {
    const err = new Error(await errorText(r)) as Error & { status?: number };
    err.status = r.status;
    throw err;
  }
  return r.json();
}

export async function validateDemoAccessToken(token: string): Promise<BookingAccessValidation> {
  const r = await fetch(`${BACKEND}/api/scheduling/access/${encodeURIComponent(token)}`, { cache: 'no-store' });
  if (!r.ok) {
    const err = new Error(await errorText(r)) as Error & { status?: number };
    err.status = r.status;
    throw err;
  }
  return r.json();
}

export async function activateScheduledDemo(token: string): Promise<ActivatedScheduledDemo> {
  const r = await fetch(`${BACKEND}/api/scheduling/access/${encodeURIComponent(token)}/activate`, {
    method: 'POST',
  });
  if (!r.ok) {
    const err = new Error(await errorText(r)) as Error & { status?: number };
    err.status = r.status;
    throw err;
  }
  return r.json();
}

export async function rescheduleDemoByToken(
  token: string,
  payload: { new_start_at: string; new_timezone?: string },
): Promise<CreatedBookingResponse> {
  const r = await fetch(`${BACKEND}/api/scheduling/access/${encodeURIComponent(token)}/reschedule`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!r.ok) {
    const err = new Error(await errorText(r)) as Error & { status?: number };
    err.status = r.status;
    throw err;
  }
  return r.json();
}

export async function cancelDemoByToken(token: string, reason = ''): Promise<PublicBookingSummary> {
  const r = await fetch(`${BACKEND}/api/scheduling/access/${encodeURIComponent(token)}/cancel`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
  if (!r.ok) {
    const err = new Error(await errorText(r)) as Error & { status?: number };
    err.status = r.status;
    throw err;
  }
  return r.json();
}

export function adminSchedulingConfig(): Promise<SchedulingConfigData> {
  return api('/api/admin/scheduling/config');
}

export function updateAdminSchedulingConfig(
  payload: Partial<Omit<SchedulingConfigData, 'id' | 'updated_at'>>,
): Promise<SchedulingConfigData> {
  return api('/api/admin/scheduling/config', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function adminSchedulingBlocks(): Promise<{ blocks: SchedulingBlockItem[] }> {
  return api('/api/admin/scheduling/blocks');
}

export function createAdminSchedulingBlock(payload: {
  title: string;
  block_date?: string | null;
  start_at?: string | null;
  end_at?: string | null;
  is_all_day?: boolean;
}): Promise<{ block: SchedulingBlockItem }> {
  return api('/api/admin/scheduling/blocks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteAdminSchedulingBlock(blockId: string): Promise<{ deleted: boolean }> {
  return api(`/api/admin/scheduling/blocks/${encodeURIComponent(blockId)}`, { method: 'DELETE' });
}

export function adminSchedulingBookings(params?: {
  search?: string;
  status?: string;
  date?: string;
}): Promise<{ overview: AdminBookingOverview; bookings: AdminBookingItem[] }> {
  const q = new URLSearchParams();
  if (params?.search?.trim()) q.set('search', params.search.trim());
  if (params?.status?.trim()) q.set('status', params.status.trim());
  if (params?.date?.trim()) q.set('date', params.date.trim());
  const suffix = q.toString() ? `?${q}` : '';
  return api(`/api/admin/scheduling/bookings${suffix}`);
}

export function adminSchedulingBookingDetail(bookingId: string): Promise<{ booking: AdminBookingItem }> {
  return api(`/api/admin/scheduling/bookings/${encodeURIComponent(bookingId)}`);
}

export function adminCancelBooking(bookingId: string, reason = ''): Promise<{ booking: AdminBookingItem }> {
  return api(`/api/admin/scheduling/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function adminRescheduleBooking(
  bookingId: string,
  payload: { new_start_at: string; new_timezone?: string },
): Promise<{ booking: AdminBookingItem }> {
  return api(`/api/admin/scheduling/bookings/${encodeURIComponent(bookingId)}/reschedule`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function adminUpdateBookingStatus(bookingId: string, status: string): Promise<{ booking: AdminBookingItem }> {
  return api(`/api/admin/scheduling/bookings/${encodeURIComponent(bookingId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function adminRetryBookingEmail(bookingId: string): Promise<{ booking: AdminBookingItem }> {
  return api(`/api/admin/scheduling/bookings/${encodeURIComponent(bookingId)}/retry-email`, {
    method: 'POST',
  });
}
