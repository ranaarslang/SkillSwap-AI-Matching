import { useCallback, useEffect, useRef, useState } from 'react'
import type { AdminStats, AdminUser, ChatMessage, MatchProfile, PasswordResetRequest, Review, SessionItem, User } from '../api'
import { api, ApiError, displayName, formatLocation } from '../api'
import { Avatar, Chip, StatusBadge } from './ui'
import AdminUserDetail from './AdminUserDetail'
import AdminDashboard from './AdminDashboard'
import AdminReports from './AdminReports'
import AdminSkills from './AdminSkills'
import AdminAnalytics from './AdminAnalytics'
import { AdminSupportInbox } from './SupportChat'
import AdminAnnouncements from './AdminAnnouncements'
import AdminAuditLog from './AdminAuditLog'
import AdminExport from './AdminExport'

/** CRM Dashboard design (user-chosen reference, 2026-12-07): the admin
 * console is a purple-gradient, light-canvas dashboard with a dark
 * navy sidebar (App.tsx) — one look, no theme picker. The old
 * gold/emerald/copper themes were rejected by the user and are gone;
 * AdminTheme survives only as a type so AuthScreen's prop stays
 * valid. */
export type AdminTheme = 'crm'
export type AdminTab = 'dashboard' | 'support' | 'users' | 'sessions' | 'reviews' | 'approvals' | 'password-resets' | 'reports' | 'skills' | 'analytics' | 'announcements' | 'audit' | 'export'

interface Props {
  currentUserId: number
  /** Controlled by App.tsx so the desktop sidebar can list the sections
   * (CRM layout); falls back to internal state if not provided. */
  tab?: AdminTab
  onTabChange?: (t: AdminTab) => void
  /** A search query from the App top bar: applied to the Users tab. */
  externalSearch?: string
  onMessage: (profile: MatchProfile) => void
  /** Place an in-app video call to a user (App owns the CallManager). */
  onCall: (user: User) => void
}

const SESSION_STATUSES = ['', 'PENDING', 'ACCEPTED', 'COMPLETED', 'CANCELLED']

export default function AdminPanel({ currentUserId, tab: controlledTab, onTabChange, externalSearch, onMessage, onCall }: Props) {
  const [internalTab, setInternalTab] = useState<AdminTab>('dashboard')
  const tab = controlledTab ?? internalTab
  const setTab = onTabChange ?? setInternalTab
  const [detailUserId, setDetailUserId] = useState<number | null>(null)
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [sessions, setSessions] = useState<SessionItem[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [approvals, setApprovals] = useState<ChatMessage[]>([])
  // Round 8: Password Resets queue — students who forgot their
  // password. `tempPassword` is shown once after a resolve; it is
  // never stored anywhere else.
  const [passwordResets, setPasswordResets] = useState<PasswordResetRequest[]>([])
  const [tempPassword, setTempPassword] = useState<{ username: string; password: string } | null>(null)
  const [busyResetId, setBusyResetId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyUserId, setBusyUserId] = useState<number | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)
  const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null)
  const [busySessionId, setBusySessionId] = useState<number | null>(null)
  const searchRef = useRef('')

  const loadUsers = useCallback(async (q?: string) => {
    try {
      setUsers(await api.getAdminUsers(q || undefined))
    } catch {
      /* keep old list; error shown on full load */
    }
  }, [])

  const loadApprovals = useCallback(async () => {
    try {
      setApprovals(await api.getMessageApprovals())
    } catch {
      /* keep old list; error shown on full load */
    }
  }, [])

  const loadPasswordResets = useCallback(async () => {
    try {
      setPasswordResets(await api.getAdminPasswordResetRequests())
    } catch {
      /* keep old list; error shown on full load */
    }
  }, [])

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [s, u, sess, r, a, pr] = await Promise.all([
        api.getAdminStats(),
        api.getAdminUsers(),
        api.getAdminSessions(),
        api.getAdminReviews(),
        api.getMessageApprovals(),
        api.getAdminPasswordResetRequests(),
      ])
      setStats(s)
      setUsers(u)
      setSessions(sess)
      setReviews(r)
      setApprovals(a)
      setPasswordResets(pr)
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not load admin data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  // A new user can sign up while the panel is open — the list loaded at
  // mount goes stale. Re-fetch the users list (and the stats, so the
  // "Total users" card can't disagree with the Users tab count) every
  // time the Users view is opened, so new signups always show.
  // The same staleness applies to the approvals queue: a held message
  // can arrive while the panel is open.
  useEffect(() => {
    if (tab === 'users') {
      loadUsers(searchRef.current)
      api.getAdminStats().then(setStats).catch(() => undefined)
    }
    if (tab === 'approvals') {
      loadApprovals()
    }
    if (tab === 'password-resets') {
      loadPasswordResets()
    }
  }, [tab, loadUsers, loadApprovals, loadPasswordResets])

  // Header search (App top bar): an outside query jumps to the Users
  // tab and filters it. Guarded by a ref so the same query is applied
  // once, not on every render.
  const prevExternalSearch = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (!externalSearch?.trim()) return
    if (prevExternalSearch.current === externalSearch) return
    prevExternalSearch.current = externalSearch
    setTab('users')
    void searchUsers(externalSearch)
  }, [externalSearch, setTab])

  // While the Approvals tab is open, a new held message can arrive at
  // any time — poll the queue so the admin sees it without leaving the
  // tab (the Refresh button below does the same on demand).
  useEffect(() => {
    if (tab !== 'approvals') return
    const t = window.setInterval(loadApprovals, 20000)
    return () => window.clearInterval(t)
  }, [tab, loadApprovals])

  async function searchUsers(q: string) {
    setSearch(q)
    searchRef.current = q
    await loadUsers(q)
  }

  async function filterSessions(status: string) {
    setStatusFilter(status)
    try {
      setSessions(await api.getAdminSessions(status || undefined))
    } catch {
      /* keep old list */
    }
  }

  async function toggleActive(u: AdminUser) {
    if (u.user.id === currentUserId) return
    setBusyUserId(u.user.id)
    setNotice('')
    setError('')
    try {
      const updated = await api.adminToggleUserActive(u.user.id)
      setUsers((prev) => prev.map((x) => (x.user.id === updated.user.id ? updated : x)))
      setNotice(
        `${displayName(updated.user)} is now ${updated.is_active ? 'active' : 'deactivated'}.`,
      )
      const s = await api.getAdminStats()
      setStats(s)
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not change the account status.')
    } finally {
      setBusyUserId(null)
    }
  }

  async function deleteReview(r: Review) {
    setConfirmDeleteId(null)
    setNotice('')
    setError('')
    try {
      const res = await api.adminDeleteReview(r.id)
      setReviews((prev) => prev.filter((x) => x.id !== r.id))
      setNotice(
        `Review deleted. ${displayName(r.reviewee ?? { id: 0, username: '', full_name: '', email: '' })}'s trust score is now ${res.trust_score}.`,
      )
      const [s, u] = await Promise.all([api.getAdminStats(), api.getAdminUsers(search || undefined)])
      setStats(s)
      setUsers(u)
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not delete the review.')
    }
  }

  async function cancelSession(s: SessionItem) {
    setConfirmCancelId(null)
    setBusySessionId(s.id)
    setNotice('')
    setError('')
    try {
      const updated = await api.adminCancelSession(s.id)
      setSessions((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
      setNotice(`Session "${updated.title || 'Skill swap session'}" cancelled.`)
      const statsRes = await api.getAdminStats()
      setStats(statsRes)
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not cancel the session.')
    } finally {
      setBusySessionId(null)
    }
  }

  // Round 3c: Message Approvals — a held chat message (phone number or
  // link) is delivered only when the admin approves it, or never when
  // rejected. The message leaves the queue either way.
  const [busyApprovalId, setBusyApprovalId] = useState<number | null>(null)

  async function decideApproval(m: ChatMessage, approve: boolean) {
    setBusyApprovalId(m.id)
    setNotice('')
    setError('')
    try {
      if (approve) {
        await api.approveMessage(m.id)
        setNotice(`Message from ${displayName(m.sender)} to ${displayName(m.recipient)} approved and delivered.`)
      } else {
        await api.rejectMessage(m.id)
        setNotice(`Message from ${displayName(m.sender)} to ${displayName(m.recipient)} rejected — it will never be delivered.`)
      }
      setApprovals((prev) => prev.filter((x) => x.id !== m.id))
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not decide the message.')
    } finally {
      setBusyApprovalId(null)
    }
  }

  // Round 8: Password Resets — resolving generates a temporary
  // password for the student (shown once, below); the admin shares it
  // with the student, who then changes it after login. Dismissing
  // closes the request without touching the password.
  async function resolvePasswordReset(r: PasswordResetRequest) {
    setBusyResetId(r.id)
    setNotice('')
    setError('')
    setTempPassword(null)
    try {
      const res = await api.adminResolvePasswordResetRequest(r.id)
      setTempPassword({ username: r.user.username, password: res.temporary_password })
      setNotice(`Temporary password generated for ${displayName(r.user)} — share it with them once, then ask them to change it after login.`)
      setPasswordResets((prev) => prev.map((x) => (x.id === r.id ? res.request : x)))
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not generate a temporary password.')
    } finally {
      setBusyResetId(null)
    }
  }

  async function dismissPasswordReset(r: PasswordResetRequest) {
    setBusyResetId(r.id)
    setNotice('')
    setError('')
    try {
      const updated = await api.adminDismissPasswordResetRequest(r.id)
      setNotice(`Password reset request from ${displayName(r.user)} dismissed — their password was not changed.`)
      setPasswordResets((prev) => prev.map((x) => (x.id === r.id ? updated : x)))
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not dismiss the request.')
    } finally {
      setBusyResetId(null)
    }
  }

  const TAB_TITLES: Record<AdminTab, { title: string; sub: string }> = {
    dashboard: { title: 'Dashboard', sub: 'Platform overview — users, sessions, approvals and growth at a glance.' },
    users: { title: 'Users', sub: 'Every account on the platform — search, view, activate or deactivate.' },
    sessions: { title: 'Sessions', sub: 'All booked skill swaps — filter by status, cancel if needed.' },
    reviews: { title: 'Reviews', sub: 'Session feedback — deleting a review recalculates the trust score.' },
    approvals: { title: 'Message Approvals', sub: 'Held chat messages (a phone number or a link) — approve to deliver, reject to block.' },
    'password-resets': { title: 'Password Resets', sub: 'Students who forgot their password — generate a temporary password and share it with them once.' },
    support: { title: 'Support Inbox', sub: 'Direct messages from students — open a thread and reply.' },
    reports: { title: 'Reports', sub: 'User reports — review and resolve.' },
    skills: { title: 'Skills', sub: 'The skill catalog — what students pick at signup and profile edit.' },
    analytics: { title: 'Analytics', sub: 'Growth and session trends, computed live from the platform data.' },
    announcements: { title: 'Announcements', sub: 'Messages shown to every student at the top of their app.' },
    audit: { title: 'Audit Log', sub: 'Every admin action, recorded.' },
    export: { title: 'Export', sub: 'Download platform data as CSV.' },
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="eyebrow">Staff Only</p>
        <h1 className="page-title mt-1">{TAB_TITLES[tab].title}</h1>
        <p className="mt-1 text-sm text-[var(--adm-text-dim)]">{TAB_TITLES[tab].sub}</p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700 ring-1 ring-inset ring-red-200">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-lg bg-[var(--adm-accent-soft)] px-3 py-2.5 text-sm text-[var(--adm-accent-text)] ring-1 ring-inset ring-[var(--adm-accent-ring)]">
          {notice}
        </div>
      )}

      {/* User detail view replaces the dashboard sections */}
      {detailUserId !== null ? (
        <AdminUserDetail
          userId={detailUserId}
          currentUserId={currentUserId}
          onBack={() => {
            setDetailUserId(null)
            loadAll()
          }}
          onMessage={onMessage}
          onCall={onCall}
        />
      ) : (
        <>

      {/* Section tabs — phones only: on desktop the sidebar lists the
          sections (CRM layout). 11 sections now, including Dashboard. */}
      <div className="flex flex-wrap gap-1 rounded-lg bg-[var(--adm-surface-2)] p-1 md:hidden" role="tablist" aria-label="Admin sections">
        {(
          [
            { id: 'dashboard', label: 'Dashboard' },
            { id: 'users', label: `Users (${users.length})` },
            { id: 'sessions', label: `Sessions (${sessions.length})` },
            { id: 'reviews', label: `Reviews (${reviews.length})` },
            { id: 'approvals', label: `Approvals (${approvals.length})` },
            { id: 'password-resets', label: `Password Resets (${passwordResets.filter((r) => r.status === 'pending').length})` },
            { id: 'support', label: 'Support Inbox' },
            { id: 'reports', label: 'Reports' },
            { id: 'skills', label: 'Skills' },
            { id: 'analytics', label: 'Analytics' },
            { id: 'announcements', label: 'Announcements' },
            { id: 'audit', label: 'Audit log' },
            { id: 'export', label: 'Export' },
          ] as { id: AdminTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
              tab === t.id ? 'bg-[var(--adm-accent-soft)] text-[var(--adm-accent-text)] shadow-sm ring-1 ring-inset ring-[var(--adm-accent-ring)]' : 'text-[var(--adm-text-dim)] hover:text-[var(--adm-text)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'dashboard' && (
        <AdminDashboard
          stats={stats}
          users={users}
          sessions={sessions}
          approvals={approvals}
          passwordResets={passwordResets}
          loading={loading}
          onTabChange={setTab}
          onViewUser={setDetailUserId}
          onDecideApproval={decideApproval}
        />
      )}

      {tab === 'users' && (
        <section>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={search}
              onChange={(e) => searchUsers(e.target.value)}
              placeholder="Search by name, username or email…"
              aria-label="Search users"
              className="input-dark min-w-[220px] flex-1"
            />
            <button
              onClick={loadAll}
              className="btn-admin-secondary"
            >
              Refresh
            </button>
          </div>
          {users.length === 0 ? (
            <p className="card p-6 text-sm text-[var(--adm-text-dim)]">
              {search ? `No users match "${search}".` : 'No users yet.'}
            </p>
          ) : (
            <div className="overflow-x-auto card">
              <table className="w-full min-w-[880px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--adm-border)] bg-[var(--adm-surface-2)] text-xs uppercase tracking-wider text-[var(--adm-text-dim)]">
                    <th className="px-3 py-2.5 font-semibold">ID</th>
                    <th className="px-3 py-2.5 font-semibold">User</th>
                    <th className="px-3 py-2.5 font-semibold">Joined</th>
                    <th className="px-3 py-2.5 font-semibold">Location</th>
                    <th className="px-3 py-2.5 font-semibold">Teaches</th>
                    <th className="px-3 py-2.5 font-semibold">Wants to learn</th>
                    <th className="px-3 py-2.5 font-semibold">Trust</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-3 py-2.5 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const isSelf = u.user.id === currentUserId
                    const isNew = Date.now() - new Date(u.date_joined).getTime() < 7 * 24 * 60 * 60 * 1000
                    return (
                      <tr key={u.user.id} className="border-b border-[var(--adm-border)] last:border-0 hover:bg-[var(--adm-surface-2)]">
                        <td className="px-3 py-2.5 font-mono text-xs font-semibold text-[var(--adm-text)]">{u.user.id}</td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-3">
                            <Avatar user={u.user} color={u.avatar_color} size="sm" />
                            <div className="min-w-0">
                              <p className="font-semibold text-[var(--adm-text)]">
                                {displayName(u.user)}
                                {u.is_staff && <span className="ml-2 rounded-full bg-[var(--adm-accent)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Admin</span>}
                              </p>
                              <p className="truncate text-xs text-[var(--adm-text-dim)]">@{u.user.username} · {u.user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="text-[var(--adm-text-dim)]">{new Date(u.date_joined).toLocaleDateString()}</span>
                          {isNew && (
                            <span className="ml-2 rounded-full bg-[var(--adm-accent-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--adm-accent-text)] ring-1 ring-inset ring-[var(--adm-accent-ring)]">New</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-[var(--adm-text-dim)]">{formatLocation(u) || '—'}</td>
                        <td className="max-w-[180px] px-3 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {u.teach_skills.length ? u.teach_skills.map((s) => <Chip key={s}>{s}</Chip>) : <span className="text-[var(--adm-text-faint)]">—</span>}
                          </div>
                        </td>
                        <td className="max-w-[180px] px-3 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {u.learn_skills.length ? u.learn_skills.map((s) => <Chip key={s} tone="emerald">{s}</Chip>) : <span className="text-[var(--adm-text-faint)]">—</span>}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-[var(--adm-text)]">★ {u.trust_score}</td>
                        <td className="px-3 py-2.5">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${u.is_active ? 'bg-[var(--adm-accent-soft)] text-[var(--adm-accent-text)] ring-1 ring-inset ring-[var(--adm-accent-ring)]' : 'bg-red-500/15 text-red-300 ring-1 ring-inset ring-red-500/30'}`}>
                            {u.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex gap-2">
                            <button
                              onClick={() => setDetailUserId(u.user.id)}
                              className="btn-admin-secondary px-3 py-1.5 text-xs"
                            >
                              View
                            </button>
                            <button
                              onClick={() => onCall(u.user)}
                              disabled={isSelf}
                              title={isSelf ? 'You cannot call yourself.' : `Video call ${displayName(u.user)}`}
                              aria-label={`Video call ${displayName(u.user)}`}
                              className="btn-admin-secondary px-3 py-1.5 text-xs disabled:opacity-40"
                            >
                              📹 Call
                            </button>
                            <button
                              onClick={() => toggleActive(u)}
                              disabled={isSelf || busyUserId === u.user.id}
                              title={isSelf ? 'You cannot deactivate your own account.' : undefined}
                              className="btn-admin-secondary px-3 py-1.5 text-xs disabled:opacity-40"
                            >
                              {busyUserId === u.user.id ? 'Saving…' : u.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'sessions' && (
        <section>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <label htmlFor="admin-session-filter" className="text-sm font-semibold text-[var(--adm-text-dim)]">Status</label>
            <select
              id="admin-session-filter"
              value={statusFilter}
              onChange={(e) => filterSessions(e.target.value)}
              className="input-dark w-auto"
            >
              {SESSION_STATUSES.map((s) => (
                <option key={s || 'all'} value={s}>{s === '' ? 'All statuses' : s.charAt(0) + s.slice(1).toLowerCase()}</option>
              ))}
            </select>
          </div>
          {sessions.length === 0 ? (
            <p className="card p-6 text-sm text-[var(--adm-text-dim)]">No sessions match this filter.</p>
          ) : (
            <div className="overflow-x-auto card">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--adm-border)] bg-[var(--adm-surface-2)] text-xs uppercase tracking-wider text-[var(--adm-text-dim)]">
                    <th className="px-3 py-2.5 font-semibold">Session</th>
                    <th className="px-3 py-2.5 font-semibold">Partners</th>
                    <th className="px-3 py-2.5 font-semibold">Date</th>
                    <th className="px-3 py-2.5 font-semibold">Duration</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-3 py-2.5 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => (
                    <tr key={s.id} className="border-b border-[var(--adm-border)] last:border-0 hover:bg-[var(--adm-surface-2)]">
                      <td className="px-3 py-2.5 font-semibold text-[var(--adm-text)]">{s.title || 'Skill swap session'}</td>
                      <td className="px-3 py-2.5 text-[var(--adm-text-dim)]">
                        {displayName(s.partner_one)} ↔ {displayName(s.partner_two)}
                      </td>
                      <td className="px-3 py-2.5 text-[var(--adm-text-dim)]">{new Date(s.calendar_date).toLocaleDateString()}</td>
                      <td className="px-3 py-2.5 text-[var(--adm-text-dim)]">{s.duration_block}</td>
                      <td className="px-3 py-2.5"><StatusBadge status={s.session_status} /></td>
                      <td className="px-3 py-2.5">
                        {(s.session_status === 'PENDING' || s.session_status === 'ACCEPTED') &&
                          (confirmCancelId === s.id ? (
                            <span className="flex gap-1.5">
                              <button onClick={() => cancelSession(s)} disabled={busySessionId === s.id} className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60">
                                Confirm
                              </button>
                              <button onClick={() => setConfirmCancelId(null)} className="btn-admin-secondary px-2.5 py-1 text-xs">
                                Keep
                              </button>
                            </span>
                          ) : (
                            <button onClick={() => setConfirmCancelId(s.id)} className="rounded-lg border border-red-300 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50">
                              Cancel
                            </button>
                          ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'reviews' && (
        <section>
          {reviews.length === 0 ? (
            <p className="card p-6 text-sm text-[var(--adm-text-dim)]">No reviews yet.</p>
          ) : (
            <ul className="space-y-3">
              {reviews.map((r) => (
                <li key={r.id} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--adm-text)]">
                        {r.reviewer ? displayName(r.reviewer) : 'Unknown'} → {r.reviewee ? displayName(r.reviewee) : 'Unknown'}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-amber-500">
                        {'★'.repeat(r.rating_stars)}{'☆'.repeat(5 - r.rating_stars)}
                        <span className="ml-2 font-normal text-[var(--adm-text-dim)]">
                          {r.created_at ? new Date(r.created_at).toLocaleDateString() : ''} · Session #{r.session ?? r.session_id}
                        </span>
                      </p>
                      {r.feedback_text && <p className="mt-1.5 text-sm leading-relaxed text-[var(--adm-text-dim)]">{r.feedback_text}</p>}
                    </div>
                    {confirmDeleteId === r.id ? (
                      <span className="flex gap-2">
                        <button
                          onClick={() => deleteReview(r)}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                        >
                          Confirm delete
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="btn-admin-secondary px-3 py-1.5 text-xs"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(r.id)}
                        className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {tab === 'approvals' && (
        <section>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <p className="flex-1 text-sm text-[var(--adm-text-dim)]">
              Messages held by the chat privacy filter (a phone number or a link). The sender sees
              them as "waiting for admin approval" and the recipient does not see them at all until
              you approve. Approving delivers the message; rejecting means it is never delivered.
            </p>
            <button onClick={loadApprovals} className="btn-admin-secondary">
              Refresh
            </button>
          </div>
          {approvals.length === 0 ? (
            <p className="card p-6 text-sm text-[var(--adm-text-dim)]">No messages waiting for approval.</p>
          ) : (
            <ul className="space-y-3">
              {approvals.map((m) => (
                <li key={m.id} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--adm-text)]">
                        {displayName(m.sender)} → {displayName(m.recipient)}
                        <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700 ring-1 ring-inset ring-amber-200">
                          {m.flag_reason ? `Flagged: ${m.flag_reason}` : 'Flagged'}
                        </span>
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-[var(--adm-text)] break-words">{m.body}</p>
                      {m.attachment && (
                        <p className="mt-1 text-xs text-[var(--adm-text-dim)]">📎 {m.attachment.name} · {m.attachment.size} bytes</p>
                      )}
                      <p className="mt-1 text-xs text-[var(--adm-text-faint)]">
                        {new Date(m.created_at).toLocaleString()} · Message #{m.id}
                      </p>
                    </div>
                    <span className="flex gap-2">
                      <button
                        onClick={() => decideApproval(m, true)}
                        disabled={busyApprovalId === m.id}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {busyApprovalId === m.id ? 'Saving…' : 'Approve'}
                      </button>
                      <button
                        onClick={() => decideApproval(m, false)}
                        disabled={busyApprovalId === m.id}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                      >
                        Reject
                      </button>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {/* Round 4 sections — each loads its own data. */}
      {tab === 'password-resets' && (
        <section>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <p className="flex-1 text-sm text-[var(--adm-text-dim)]">
              Students who forgot their password and asked for help. Generating a temporary password
              resets their login immediately — share it with them once (in-app chat works), and ask
              them to change it from their profile after logging in. Dismissing closes the request
              without changing anything.
            </p>
            <button onClick={loadPasswordResets} className="btn-admin-secondary">
              Refresh
            </button>
          </div>
          {tempPassword && (
            <div role="status" className="mb-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 shadow-sm">
              <p className="font-bold">Temporary password for @{tempPassword.username} — shown once</p>
              <p className="mt-1 font-mono text-base font-extrabold tracking-wide">{tempPassword.password}</p>
              <p className="mt-1 text-xs">Copy it now and send it to the student. It will not be shown again — if it is lost, generate a new one from their user record.</p>
              <button type="button" onClick={() => setTempPassword(null)} className="mt-2 text-xs font-semibold text-amber-800 underline">Hide</button>
            </div>
          )}
          {passwordResets.length === 0 ? (
            <p className="card p-6 text-sm text-[var(--adm-text-dim)]">No password reset requests yet.</p>
          ) : (
            <ul className="space-y-3">
              {passwordResets.map((r) => (
                <li key={r.id} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--adm-text)]">
                        {displayName(r.user)} · @{r.user.username}
                        <span className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset ${r.status === 'pending' ? 'bg-amber-50 text-amber-700 ring-amber-200' : r.status === 'resolved' ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-600 ring-slate-200'}`}>
                          {r.status}
                        </span>
                      </p>
                      <p className="mt-1 text-sm text-[var(--adm-text-dim)]">{r.user.email}</p>
                      <p className="mt-1 text-xs text-[var(--adm-text-faint)]">
                        Requested {new Date(r.created_at).toLocaleString()}
                        {r.resolved_at ? ` · ${r.status} ${new Date(r.resolved_at).toLocaleString()}${r.resolved_by ? ` by @${r.resolved_by}` : ''}` : ''}
                      </p>
                    </div>
                    <span className="flex flex-wrap gap-2">
                      <button
                        onClick={() => setDetailUserId(r.user.id)}
                        className="rounded-lg border border-[var(--adm-border)] px-3 py-1.5 text-xs font-semibold text-[var(--adm-text)] hover:bg-[var(--adm-surface-2)]"
                      >
                        View user
                      </button>
                      {r.status === 'pending' && (
                        <>
                          <button
                            onClick={() => resolvePasswordReset(r)}
                            disabled={busyResetId === r.id}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            {busyResetId === r.id ? 'Saving…' : 'Generate temp password'}
                          </button>
                          <button
                            onClick={() => dismissPasswordReset(r)}
                            disabled={busyResetId === r.id}
                            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                          >
                            Dismiss
                          </button>
                        </>
                      )}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {tab === 'support' && <AdminSupportInbox />}
      {tab === 'reports' && <AdminReports />}
      {tab === 'skills' && <AdminSkills />}
      {tab === 'analytics' && <AdminAnalytics />}
      {tab === 'announcements' && <AdminAnnouncements />}
      {tab === 'audit' && <AdminAuditLog />}
      {tab === 'export' && <AdminExport />}
        </>
      )}
    </div>
  )
}
