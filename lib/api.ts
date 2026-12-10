export const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';

export type Join = {
  room: string;
  token: string;
  url: string;
  guest_token?: string | null;
  product_name?: string | null;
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
  if (!r.ok) throw new Error(await r.text());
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
};

export type IncomingCallPayload = {
  invitation_id: string;
  escalation_id: string;
  session_id: string;
  room_name: string;
  caller_identity: string;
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
