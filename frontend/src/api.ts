// API client for the Skill Swap Platform with AI Matching backend (JWT auth, per SRS/SDD).
// API base is driven ONLY by the VITE_API_URL env var (read at build/dev
// time via import.meta.env); it is never hardcoded to a host here.
export const API_BASE: string =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ||
  'http://localhost:8000/api'

export const ACCESS_KEY = 'skillswap_access'
export const REFRESH_KEY = 'skillswap_refresh'
export const USER_KEY = 'skillswap_user'

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_KEY)
}

export function wsUrlFromApiBase(): string {
  const base = API_BASE.replace(/\/api\/?$/, '')
  const wsBase = base.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:')
  return `${wsBase}/ws/chat/`
}

export interface User {
  id: number
  username: string
  full_name: string
  email: string
  is_staff?: boolean
}

export interface Profile {
  id: number
  user: User
  bio: string
  /** Country picked from the full world list (round 3c); '' for older
   * city-only profiles. */
  country: string
  /** City / area free text. */
  location: string
  availability: string
  portfolio_link: string
  avatar_color: string
  trust_score: number
  verified_badge: boolean
  teach_skills: string[]
  learn_skills: string[]
  /** Average of the user's received 1–5 star reviews; null when unrated. */
  average_rating: number | null
  /** How many reviews the user has received. */
  review_count: number
}

/** Display location as "City, Country" (either part may be missing —
 * older profiles have a city only). */
export function formatLocation(p: { location?: string; country?: string }): string {
  return [p.location?.trim(), p.country?.trim()].filter(Boolean).join(', ')
}

export interface MatchProfile extends Profile {
  match_score: number
  location_bonus: number
  same_location: boolean
  can_teach_you: string[]
  you_can_teach_them: string[]
}

export type SessionStatus = 'PENDING' | 'ACCEPTED' | 'COMPLETED' | 'CANCELLED'

export interface SessionItem {
  id: number
  partner_one: User
  partner_two: User
  title: string
  calendar_date: string
  duration_block: string
  session_status: SessionStatus | string
  created_at: string
}

export interface Conversation {
  peer: User
  last_message: {
    body: string
    created_at: string
    sender_id: number
    /** Original filename when the last message carries a file, else null. */
    attachment_name?: string | null
  } | null
  unread_count: number
  /** Round 3f: my messages held for admin approval in this thread.
   * Shown as a small badge — a held message never replaces the preview. */
  pending_count?: number
}

/** One file attached to a chat message (round 3b). `url` is a relative
 * path against the API base, signed per viewer for 1 hour. */
export interface AttachmentInfo {
  id: number
  name: string
  size: number
  content_type: string
  is_image: boolean
  url: string
}

export interface ChatMessage {
  id: number
  sender: User
  recipient: User
  body: string
  created_at: string
  is_mine: boolean
  /** Language of a code snippet, or null for a plain text message. */
  code_language: string | null
  attachment: AttachmentInfo | null
  /** Round 3c moderation: 'approved' flows instantly; 'pending' is held
   * for admin approval (visible to the sender only); 'rejected' was
   * refused by the admin and never delivered. */
  moderation_status: 'approved' | 'pending' | 'rejected'
  /** Which filter matched ('phone', 'link' or 'phone,link'); '' when clean. */
  flag_reason: string
}

/** Languages the code composer offers (must match the backend allowlist). */
export const CODE_LANGUAGES = [
  'python', 'javascript', 'typescript', 'java', 'c', 'cpp', 'csharp',
  'go', 'rust', 'ruby', 'php', 'html', 'css', 'sql', 'bash', 'json', 'other',
]

/** Resolve a signed attachment path (relative to the API root) to a
 * fetchable absolute URL. */
export function attachmentUrl(att: AttachmentInfo): string {
  return new URL(att.url, `${API_BASE}/`).toString()
}

/** Human-readable file size for attachment chips. */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export interface Review {
  id: number
  session_id: number
  rating_stars: number
  feedback_text: string
  // Returned by the API (ReviewSerializer) — used by the admin reviews list.
  session?: number
  reviewer?: User
  reviewee?: User
  created_at?: string
}

// ---- Admin (staff only) ----------------------------------------------------
export interface AdminStats {
  total_users: number
  total_students: number
  total_sessions: number
  sessions_pending: number
  sessions_accepted: number
  sessions_completed: number
  sessions_cancelled: number
  total_messages: number
  total_reviews: number
  average_trust_score: number
}

export interface AdminUser extends Profile {
  is_active: boolean
  is_staff: boolean
  date_joined: string
}

export interface AdminUserDetail extends AdminUser {
  sessions: SessionItem[]
  reviews_received: Review[]
  reviews_given: Review[]
  recent_messages: ChatMessage[]
}

// ---- Round 4 admin features (user-approved 2026-11-11) -------------------
export interface SkillCatalogGroup {
  label: string
  skills: { id: number; name: string }[]
}
export interface CatalogSkill {
  id: number
  name: string
  group: string
  is_active: boolean
  created_at: string
}
export interface UserReport {
  id: number
  reporter: User
  reported_user: User
  reason: string
  reason_label: string
  details: string
  status: 'open' | 'resolved'
  action_taken: string
  resolution_note: string
  resolved_by: User | null
  resolved_at: string | null
  created_at: string
}
export interface Announcement {
  id: number
  title: string
  body: string
  created_by: User | null
  created_at: string
  expires_at: string | null
  is_active: boolean
}
/** Round 8: one student's forgot-password request, waiting in the
 * admin's Password Resets queue (or already resolved / dismissed). */
export interface PasswordResetRequest {
  id: number
  user: User
  status: 'pending' | 'resolved' | 'dismissed'
  created_at: string
  resolved_at: string | null
  resolved_by: string | null
}
export interface AuditEntry {
  id: number
  admin: User | null
  action: string
  target_type: string
  target_id: number | null
  target_label: string
  detail: string
  created_at: string
}
export interface AdminAnalytics {
  users_per_week: { week: string; count: number }[]
  users_per_month: { month: string; count: number }[]
  sessions_by_week: { week: string; pending: number; accepted: number; completed: number; cancelled: number }[]
  total_matches: number
  total_sessions: number
  sessions_completed: number
  sessions_cancelled: number
  completion_rate: number
  total_messages: number
  total_reviews: number
}

export class ApiError extends Error {
  status: number
  detail: string
  constructor(status: number, detail: string) {
    super(detail)
    this.status = status
    this.detail = detail
  }
}

export function clearAuth() {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
  localStorage.removeItem(USER_KEY)
}

function extractDetail(data: unknown, fallback: string): string {
  if (typeof data === 'object' && data !== null) {
    const d = data as Record<string, unknown>
    if (typeof d.detail === 'string') return d.detail
    if (Array.isArray(d.non_field_errors) && typeof d.non_field_errors[0] === 'string') return d.non_field_errors[0]
    const parts = Object.values(d)
      .flat()
      .filter((v) => typeof v === 'string') as string[]
    if (parts.length) return parts.join(' ')
  }
  return fallback
}

let refreshPromise: Promise<boolean> | null = null

async function tryRefresh(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const refresh = localStorage.getItem(REFRESH_KEY)
      if (!refresh) return false
      try {
        const res = await fetch(`${API_BASE}/auth/refresh/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh }),
        })
        if (!res.ok) return false
        const data = (await res.json()) as { access?: string }
        if (!data.access) return false
        localStorage.setItem(ACCESS_KEY, data.access)
        return true
      } catch {
        return false
      } finally {
        refreshPromise = null
      }
    })()
  }
  return refreshPromise
}

/** Refresh the stored access token (used by the chat socket before each
 * reconnect attempt, so a drop after the 60-minute token lifetime can't
 * strand the socket on a dead token). Returns true when a fresh token
 * was stored. */
export const refreshAccessToken = () => tryRefresh()

async function request<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  const token = getAccessToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  }
  if (token) headers['Authorization'] = `Bearer ${token}`
  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, { ...init, headers })
  } catch {
    throw new ApiError(0, 'Could not reach the server. Is the backend running?')
  }
  if (res.status === 401 && !retried && getAccessToken()) {
    const ok = await tryRefresh()
    if (ok) return request<T>(path, init, true)
    clearAuth()
    window.dispatchEvent(new Event('skillswap:unauthorized'))
    throw new ApiError(401, 'Your session expired. Please log in again.')
  }
  const text = await res.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  if (!res.ok) {
    throw new ApiError(res.status, extractDetail(data, `Request failed (${res.status})`))
  }
  return data as T
}

export const api = {
  signup: (body: { email: string; password: string; full_name: string; teach_skills: string[]; learn_skills: string[]; country?: string; location?: string }) =>
    request<{ access: string; refresh: string; user: User }>('/auth/signup/', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: { email_or_username: string; password: string }) =>
    request<{ access: string; refresh: string; user: User }>('/auth/login/', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request('/auth/logout/', { method: 'POST', body: JSON.stringify({}) }),
  changePassword: (body: { current_password: string; new_password: string }) =>
    request<{ detail: string }>('/auth/change-password/', { method: 'POST', body: JSON.stringify(body) }),
  /** Round 8: forgot password — whether reset emails are actually
   * configured (SMTP), so the login screens show the right copy. */
  getPasswordResetStatus: () => request<{ email_configured: boolean }>('/auth/password-reset-status/'),
  /** Round 8: ask for a password reset. The response never reveals
   * whether the identifier belongs to an account; `mode` tells the UI
   * which path applies: 'email' (reset link mailed), 'queue' (request
   * sent to the admin), 'manual' (staff account, no email configured). */
  requestPasswordReset: (email_or_username: string) =>
    request<{ detail: string; mode: 'email' | 'queue' | 'manual' }>('/auth/forgot-password/', { method: 'POST', body: JSON.stringify({ email_or_username }) }),
  /** Round 8: complete an emailed reset link. */
  confirmPasswordReset: (body: { uidb64: string; token: string; new_password: string }) =>
    request<{ detail: string }>('/auth/reset-password-confirm/', { method: 'POST', body: JSON.stringify(body) }),
  getMyProfile: () => request<Profile>('/profile/me/'),
  updateMyProfile: (body: {
    full_name?: string
    bio?: string
    country?: string
    location?: string
    availability?: string
    portfolio_link?: string
    teach_skills?: string[]
    learn_skills?: string[]
  }) => request<Profile>('/profile/me/', { method: 'PUT', body: JSON.stringify(body) }),
  getProfile: (userId: number) => request<Profile>(`/profiles/${userId}/`),
  /** Live directory search by name/username (min 2 chars, students only). */
  searchUsers: (q: string) =>
    request<Profile[]>(`/users/search/?q=${encodeURIComponent(q)}`),
  getMatches: () => request<MatchProfile[]>('/matches/'),
  getCommunity: () => request<MatchProfile[]>('/community/'),
  getSessions: () => request<SessionItem[]>('/sessions/'),
  createSession: (body: { partner_id: number; calendar_date: string; duration_block: string; title?: string }) =>
    request<SessionItem>('/sessions/', { method: 'POST', body: JSON.stringify(body) }),
  updateSession: (id: number, body: { session_status: string }) =>
    request<SessionItem>(`/sessions/${id}/`, { method: 'PUT', body: JSON.stringify(body) }),
  getSupportAdmin: () => request<{ admin: User | null }>('/support/admin/'),
  getConversations: () => request<Conversation[]>('/conversations/'),
  getMessages: (peerId: number) => request<ChatMessage[]>(`/messages/?peer=${peerId}`),
  sendMessage: (body: { recipient_id: number; body: string; code_language?: string }) =>
    request<ChatMessage>('/messages/', { method: 'POST', body: JSON.stringify(body) }),
  /** Send a file inside a chat (multipart). The returned message carries
   * the attachment with a signed download URL. */
  uploadMessage: async (form: FormData): Promise<ChatMessage> => {
    const token = getAccessToken()
    const headers: Record<string, string> = {}
    if (token) headers['Authorization'] = `Bearer ${token}`
    let res: Response
    try {
      res = await fetch(`${API_BASE}/messages/upload/`, { method: 'POST', headers, body: form })
    } catch {
      throw new ApiError(0, 'Could not reach the server. Is the backend running?')
    }
    if (res.status === 401 && token) {
      const ok = await tryRefresh()
      if (ok) return api.uploadMessage(form)
      clearAuth()
      window.dispatchEvent(new Event('skillswap:unauthorized'))
      throw new ApiError(401, 'Your session expired. Please log in again.')
    }
    const text = await res.text()
    let data: unknown = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = text
    }
    if (!res.ok) throw new ApiError(res.status, extractDetail(data, `Upload failed (${res.status})`))
    return data as ChatMessage
  },
  createReview: (body: { session_id: number; rating_stars: number; feedback_text: string }) =>
    request<Review>('/reviews/', { method: 'POST', body: JSON.stringify(body) }),
  getReviews: (userId: number) => request<Review[]>(`/reviews/?user=${userId}`),
  /** Reviews authored by the current user (used by the Feedback Hub to
   * hide partners already reviewed — REQ-05.1, round-3c audit fix). */
  getMyReviews: () => request<Review[]>('/reviews/?author=me'),
  // Admin (staff only — the API returns 403 for non-staff users)
  getAdminStats: () => request<AdminStats>('/admin/stats/'),
  getAdminUsers: (q?: string) =>
    request<AdminUser[]>(`/admin/users/${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  getAdminUserDetail: (userId: number) => request<AdminUserDetail>(`/admin/users/${userId}/`),
  adminToggleUserActive: (userId: number) =>
    request<AdminUser>(`/admin/users/${userId}/toggle-active/`, { method: 'POST', body: JSON.stringify({}) }),
  /** Round 3c audit fix (SRS REQ-01.4): toggle the profile validation badge. */
  adminToggleVerified: (userId: number) =>
    request<AdminUser>(`/admin/users/${userId}/toggle-verified/`, { method: 'POST', body: JSON.stringify({}) }),
  adminResetPassword: (userId: number, password?: string) =>
    request<{ detail: string; temporary_password: string; generated: boolean; advise: string }>(
      `/admin/users/${userId}/reset-password/`,
      { method: 'POST', body: JSON.stringify(password ? { password } : {}) },
    ),
  adminSetTrust: (userId: number, trust_score: number) =>
    request<AdminUser>(`/admin/users/${userId}/set-trust/`, { method: 'POST', body: JSON.stringify({ trust_score }) }),
  /** Round 8: the Password Resets queue — students who forgot their
   * password and asked the admin for help. */
  getAdminPasswordResetRequests: (status?: string) =>
    request<PasswordResetRequest[]>(`/admin/password-reset-requests/${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  /** Round 8: resolve a reset request — generates a temporary
   * password for the student (shown once, share it with them). */
  adminResolvePasswordResetRequest: (requestId: number) =>
    request<{ detail: string; temporary_password: string; generated: boolean; advise: string; request: PasswordResetRequest }>(
      `/admin/password-reset-requests/${requestId}/resolve/`,
      { method: 'POST', body: JSON.stringify({}) },
    ),
  /** Round 8: dismiss a reset request without changing the password. */
  adminDismissPasswordResetRequest: (requestId: number) =>
    request<PasswordResetRequest>(
      `/admin/password-reset-requests/${requestId}/dismiss/`,
      { method: 'POST', body: JSON.stringify({}) },
    ),
  getAdminSessions: (status?: string) =>
    request<SessionItem[]>(`/admin/sessions/${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  adminCancelSession: (sessionId: number) =>
    request<SessionItem>(`/admin/sessions/${sessionId}/cancel/`, { method: 'POST', body: JSON.stringify({}) }),
  getAdminReviews: () => request<Review[]>('/admin/reviews/'),
  adminDeleteReview: (reviewId: number) =>
    request<{ detail: string; target_user_id: number; trust_score: number }>(`/admin/reviews/${reviewId}/`, { method: 'DELETE' }),
  adminDeleteMessage: (messageId: number) =>
    request<{ detail: string }>(`/admin/messages/${messageId}/`, { method: 'DELETE' }),
  /** Round 3c: the Message Approvals queue — messages held by the
   * privacy filter (phone number or link), waiting for the admin. */
  getMessageApprovals: () => request<ChatMessage[]>('/admin/message-approvals/'),
  approveMessage: (messageId: number) =>
    request<ChatMessage>(`/admin/message-approvals/${messageId}/approve/`, { method: 'POST', body: JSON.stringify({}) }),
  rejectMessage: (messageId: number) =>
    request<ChatMessage>(`/admin/message-approvals/${messageId}/reject/`, { method: 'POST', body: JSON.stringify({}) }),
  /** Round 4: the backend skill catalog (public — used by the signup
   * and profile SkillPicker). Falls back to the hardcoded list when
   * the request fails. */
  getSkillCatalog: () => request<SkillCatalogGroup[]>('/skills/'),
  /** Round 4: report another user (students). */
  createReport: (body: { reported_user_id: number; reason: string; details?: string }) =>
    request<UserReport>('/reports/', { method: 'POST', body: JSON.stringify(body) }),
  /** Round 4: active announcements for all students (dismissible banner). */
  getAnnouncements: () => request<Announcement[]>('/announcements/'),
  // Round 4 admin: reports queue
  getAdminReports: (status?: string) =>
    request<UserReport[]>(`/admin/reports/${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  adminResolveReport: (reportId: number, action: string, note?: string) =>
    request<UserReport>(`/admin/reports/${reportId}/resolve/`, { method: 'POST', body: JSON.stringify({ action, note: note || '' }) }),
  // Round 4 admin: skills catalog management
  getAdminSkills: () => request<CatalogSkill[]>('/admin/skills/'),
  adminCreateSkill: (name: string, group: string) =>
    request<CatalogSkill>('/admin/skills/', { method: 'POST', body: JSON.stringify({ name, group }) }),
  adminUpdateSkill: (skillId: number, body: { name?: string; group?: string }) =>
    request<CatalogSkill>(`/admin/skills/${skillId}/`, { method: 'PUT', body: JSON.stringify(body) }),
  adminDeleteSkill: (skillId: number) =>
    request<{ detail: string; label: string }>(`/admin/skills/${skillId}/`, { method: 'DELETE' }),
  // Round 4 admin: analytics, announcements, audit log
  getAdminAnalytics: () => request<AdminAnalytics>('/admin/analytics/'),
  getAdminAnnouncements: () => request<Announcement[]>('/admin/announcements/'),
  adminCreateAnnouncement: (body: { title: string; body: string; expires_at?: string }) =>
    request<Announcement>('/admin/announcements/', { method: 'POST', body: JSON.stringify(body) }),
  adminDeleteAnnouncement: (announcementId: number) =>
    request<{ detail: string; label: string }>(`/admin/announcements/${announcementId}/`, { method: 'DELETE' }),
  getAdminAuditLog: (action?: string, q?: string) => {
    const params = new URLSearchParams()
    if (action) params.set('action', action)
    if (q) params.set('q', q)
    const suffix = params.toString() ? `?${params.toString()}` : ''
    return request<AuditEntry[]>(`/admin/audit-log/${suffix}`)
  },
  /** Round 4 admin: CSV export. Returns the file as a browser download
   * (raw Response, not JSON). */
  downloadAdminCsv: async (kind: 'users' | 'sessions' | 'reviews') => {
    const token = getAccessToken()
    const res = await fetch(`${API_BASE}/admin/export/${kind}.csv`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    if (!res.ok) throw new ApiError(res.status, 'Could not download the export.')
    const blob = await res.blob()
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    const stamp = new Date().toISOString().slice(0, 10)
    a.href = url
    a.download = `skillswap-${kind}-${stamp}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.URL.revokeObjectURL(url)
  },
}

// ---- WebSocket live chat helper -------------------------------------------
// Connects to ws(s)://<api-host>/ws/chat/?token=<JWT access token>.
// Reconnects automatically on drop: exponential backoff capped at 15s,
// retrying until the socket is closed by us, and refreshing the access
// token before every attempt. Two failure modes made the old 5-retry
// version strand the socket offline: (a) a cold free-tier backend takes
// ~30-60s to wake, longer than the ~30s the 5 retries covered; (b) the
// access token lives 60 min, so a drop after an hour retried on a dead
// token (server closes 4401) and then gave up.
export type WsStatus = 'connecting' | 'live' | 'offline'

export class ChatSocket {
  private ws: WebSocket | null = null
  private retries = 0
  private closedByUs = false
  /** Call-signaling frames sent while the socket is down (reconnecting)
   * are queued, not dropped — a lost offer/answer/ICE frame used to kill
   * a call silently after Accept, with both sides stuck on
   * "Connecting…". Flushed in order when the socket opens. */
  private pendingCallFrames: string[] = []
  onMessage: ((msg: ChatMessage) => void) | null = null
  onStatus: ((s: WsStatus) => void) | null = null
  onReconnect: (() => void) | null = null
  /** Video-call signaling frames (call.incoming / call.accepted / …). */
  onCallEvent: ((ev: Record<string, unknown>) => void) | null = null

  connect() {
    const token = getAccessToken()
    if (!token) return
    this.closedByUs = false
    this.retries = 0
    this.openSocket(token)
  }

  private openSocket(token: string) {
    this.onStatus?.('connecting')
    const url = `${wsUrlFromApiBase()}?token=${encodeURIComponent(token)}`
    let ws: WebSocket
    try {
      ws = new WebSocket(url)
    } catch {
      this.scheduleReconnect()
      return
    }
    this.ws = ws
    ws.onopen = () => {
      const wasReconnect = this.retries > 0
      this.retries = 0
      this.onStatus?.('live')
      if (wasReconnect) this.onReconnect?.()
      // Flush queued call-signaling frames (see sendCall).
      const queued = this.pendingCallFrames
      this.pendingCallFrames = []
      for (const frame of queued) {
        try {
          ws.send(frame)
        } catch {
          /* socket died again — the frame is dropped, not re-queued */
        }
      }
    }
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data as string)
        if (data?.type === 'chat.message' && data.message) {
          this.onMessage?.(data.message as ChatMessage)
        } else if (typeof data?.type === 'string' && data.type.startsWith('call.')) {
          this.onCallEvent?.(data as Record<string, unknown>)
        }
      } catch {
        /* ignore malformed frames */
      }
    }
    ws.onclose = () => {
      this.ws = null
      if (!this.closedByUs) {
        this.onStatus?.('offline')
        this.scheduleReconnect()
      }
    }
    ws.onerror = () => {
      // onclose will follow; reconnect is handled there
    }
  }

  private scheduleReconnect() {
    if (this.closedByUs) return
    const delay = Math.min(1000 * 2 ** this.retries, 15000)
    this.retries += 1
    window.setTimeout(async () => {
      if (this.closedByUs) return
      // Fresh token for every attempt: the stored access token may have
      // expired while the socket was down (60-minute lifetime), and the
      // refresh endpoint is what revives it. A failed refresh (backend
      // still asleep) is fine — we retry again after the next delay.
      await refreshAccessToken()
      if (this.closedByUs) return
      const token = getAccessToken()
      if (!token) return
      this.openSocket(token)
    }, delay)
  }

  send(recipientId: number, body: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'chat.message', recipient_id: recipientId, body }))
    }
  }

  /** Send one call-signaling frame (call.invite / call.offer / …).
   * If the socket is down, queue it for the reconnect instead of
   * silently dropping it — a dropped offer/answer is a dead call. */
  sendCall(type: string, payload: Record<string, unknown>) {
    const frame = JSON.stringify({ type, ...payload })
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(frame)
    } else if (this.pendingCallFrames.length < 200) {
      this.pendingCallFrames.push(frame)
    }
  }

  get isOpen(): boolean {
    return !!this.ws && this.ws.readyState === WebSocket.OPEN
  }

  close() {
    this.closedByUs = true
    this.pendingCallFrames = []
    this.ws?.close()
    this.ws = null
  }
}

export function displayName(u: User): string {
  return (u.full_name || '').trim() || u.username
}

export function initials(u: User): string {
  return displayName(u)
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}
