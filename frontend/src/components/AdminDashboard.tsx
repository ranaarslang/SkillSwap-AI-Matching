import { useEffect, useMemo, useState } from 'react'
import type { AdminAnalytics, AdminStats, AdminUser, ChatMessage, PasswordResetRequest, SessionItem, UserReport } from '../api'
import { api, ApiError, displayName, formatLocation } from '../api'
import { Avatar, IconCalendar, IconChart, IconFlag, IconKey, IconStar, IconUsers } from './ui'
import type { AdminTab } from './AdminPanel'

/** CRM Dashboard overview (user-chosen reference, 2026-12-07) — the
 * admin landing tab: stat cards with real trend chips, a session
 * pipeline funnel, a user-growth area chart, a sessions-by-status
 * donut, top-skills bars, recent users, the pending-approvals queue
 * and an admin to-do list. Every number comes from the live API —
 * nothing here is invented. Pure SVG/div charts, no new dependency. */

interface Props {
  stats: AdminStats | null
  users: AdminUser[]
  sessions: SessionItem[]
  approvals: ChatMessage[]
  /** Round 8: forgot-password requests waiting in the queue. */
  passwordResets: PasswordResetRequest[]
  loading: boolean
  onTabChange: (t: AdminTab) => void
  onViewUser: (id: number) => void
  onDecideApproval: (m: ChatMessage, approve: boolean) => void
}

function Funnel({ stages }: { stages: { label: string; value: number; color: string }[] }) {
  const max = Math.max(1, ...stages.map((s) => s.value))
  const W = 400
  const rowH = 52
  const gap = 6
  return (
    <svg
      viewBox={`0 0 ${W} ${stages.length * (rowH + gap)}`}
      className="w-full"
      role="img"
      aria-label={`Session pipeline: ${stages.map((s) => `${s.label} ${s.value}`).join(', ')}`}
    >
      {stages.map((s, i) => {
        const topW = Math.max(s.value === 0 ? 0 : 10, (s.value / max) * W)
        const next = stages[i + 1]
        const botW = next ? Math.max(next.value === 0 ? 0 : 10, (next.value / max) * W) : topW * 0.85
        const y = i * (rowH + gap)
        const xTop = (W - topW) / 2
        const xBot = (W - botW) / 2
        return (
          <g key={s.label}>
            <polygon
              points={`${xTop},${y} ${xTop + topW},${y} ${xBot + botW},${y + rowH} ${xBot},${y + rowH}`}
              fill={s.color}
            />
            <text x={W / 2} y={y + rowH / 2 - 1} textAnchor="middle" fill="#fff" fontSize={15} fontWeight={800}>
              {s.value}
            </text>
            <text x={W / 2} y={y + rowH / 2 + 16} textAnchor="middle" fill="rgba(255,255,255,0.88)" fontSize={11} fontWeight={600}>
              {s.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function AreaChart({ points }: { points: { label: string; value: number }[] }) {
  const W = 560
  const H = 200
  const padL = 30
  const padR = 10
  const padT = 16
  const padB = 26
  const max = Math.max(1, ...points.map((p) => p.value))
  const x = (i: number) => padL + (i * (W - padL - padR)) / Math.max(1, points.length - 1)
  const y = (v: number) => padT + (1 - v / max) * (H - padT - padB)
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')
  const area = `${line} L${x(points.length - 1).toFixed(1)},${H - padB} L${x(0).toFixed(1)},${H - padB} Z`
  const gridVals = [0, Math.ceil(max / 2), max]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`New users per month: ${points.map((p) => `${p.label} ${p.value}`).join(', ')}`}>
      <defs>
        <linearGradient id="adm-area-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {gridVals.map((v) => (
        <g key={v}>
          <line x1={padL} y1={y(v)} x2={W - padR} y2={y(v)} stroke="#e6e1f5" strokeWidth="1" />
          <text x={padL - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill="#8b87a8">
            {v}
          </text>
        </g>
      ))}
      <path d={area} fill="url(#adm-area-fill)" />
      <path d={line} fill="none" stroke="#7c3aed" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <g key={p.label}>
          <circle cx={x(i)} cy={y(p.value)} r="4" fill="#fff" stroke="#7c3aed" strokeWidth="2.5" />
          <text x={x(i)} y={y(p.value) - 9} textAnchor="middle" fontSize="11" fontWeight="700" fill="#4c1d95">
            {p.value}
          </text>
          <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="#8b87a8">
            {MONTHS[parseInt(p.label.slice(5), 10) - 1] || p.label}
          </text>
        </g>
      ))}
    </svg>
  )
}

function Donut({ segments }: { segments: { label: string; value: number; color: string }[] }) {
  const total = segments.reduce((n, s) => n + s.value, 0)
  const r = 64
  const C = 2 * Math.PI * r
  let offset = 0
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative shrink-0" style={{ width: 160, height: 160 }}>
        <svg width="160" height="160" viewBox="0 0 160 160" className="-rotate-90" role="img" aria-label={`Sessions by status: ${segments.map((s) => `${s.label} ${s.value}`).join(', ')}`}>
          <circle cx="80" cy="80" r={r} fill="none" stroke="#ede9fe" strokeWidth="22" />
          {total > 0 &&
            segments.map((s) => {
              const len = (s.value / total) * C
              const el = (
                <circle
                  key={s.label}
                  cx="80"
                  cy="80"
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="22"
                  strokeDasharray={`${Math.max(0, len - 1.5)} ${C - Math.max(0, len - 1.5)}`}
                  strokeDashoffset={-offset}
                />
              )
              offset += len
              return el
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-extrabold tracking-tight text-[var(--adm-text)]">{total}</span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--adm-text-faint)]">Sessions</span>
        </div>
      </div>
      <ul className="min-w-[140px] flex-1 space-y-2">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-2 text-sm">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: s.color }} />
            <span className="flex-1 font-medium text-[var(--adm-text-dim)]">{s.label}</span>
            <span className="font-bold text-[var(--adm-text)]">{s.value}</span>
            <span className="w-10 text-right text-xs text-[var(--adm-text-faint)]">
              {total > 0 ? `${Math.round((s.value / total) * 100)}%` : '—'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TrendChip({ delta, versus }: { delta: number | null; versus: string }) {
  if (delta === null) return null
  const up = delta > 0
  const flat = delta === 0
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset ${
        flat
          ? 'bg-slate-100 text-slate-600 ring-slate-200'
          : up
            ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
            : 'bg-red-50 text-red-700 ring-red-200'
      }`}
      title={`${versus}: ${delta > 0 ? `+${delta}` : delta}`}
    >
      {flat ? '±0' : up ? `↑ +${delta}` : `↓ ${delta}`} {versus}
    </span>
  )
}

export default function AdminDashboard({ stats, users, sessions, approvals, passwordResets, loading, onTabChange, onViewUser, onDecideApproval }: Props) {
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null)
  const [openReports, setOpenReports] = useState<number | null>(null)

  useEffect(() => {
    let alive = true
    api
      .getAdminAnalytics()
      .then((a) => {
        if (alive) setAnalytics(a)
      })
      .catch(() => undefined)
    api
      .getAdminReports()
      .then((r: UserReport[]) => {
        if (alive) setOpenReports(r.filter((x) => x.status === 'open').length)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])

  const usersDelta = useMemo(() => {
    const m = analytics?.users_per_month ?? []
    if (m.length < 2) return null
    return m[m.length - 1].count - m[m.length - 2].count
  }, [analytics])
  const sessionsDelta = useMemo(() => {
    const w = analytics?.sessions_by_week ?? []
    if (w.length < 2) return null
    return w[w.length - 1].completed - w[w.length - 2].completed
  }, [analytics])

  const recentUsers = useMemo(
    () => [...users].sort((a, b) => +new Date(b.date_joined) - +new Date(a.date_joined)).slice(0, 5),
    [users],
  )
  const newUsersWeek = useMemo(
    () => users.filter((u) => Date.now() - new Date(u.date_joined).getTime() < 7 * 24 * 60 * 60 * 1000).length,
    [users],
  )
  const pendingSessions = stats?.sessions_pending ?? 0

  const topSkills = useMemo(() => {
    const counts = new Map<string, number>()
    users.forEach((u) => {
      u.teach_skills.forEach((s) => counts.set(s, (counts.get(s) ?? 0) + 1))
    })
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
  }, [users])
  const topSkillMax = Math.max(1, ...topSkills.map(([, n]) => n))

  const funnelStages = stats
    ? [
        { label: 'Sessions booked', value: stats.total_sessions, color: '#7c3aed' },
        { label: 'Accepted', value: stats.sessions_accepted + stats.sessions_completed, color: '#3b82f6' },
        { label: 'Completed', value: stats.sessions_completed, color: '#f59e0b' },
      ]
    : []
  const donutSegments = stats
    ? [
        { label: 'Pending', value: stats.sessions_pending, color: '#f59e0b' },
        { label: 'Accepted', value: stats.sessions_accepted, color: '#38bdf8' },
        { label: 'Completed', value: stats.sessions_completed, color: '#10b981' },
        { label: 'Cancelled', value: stats.sessions_cancelled, color: '#f87171' },
      ]
    : []

  const tasks: { label: string; tab: AdminTab; due: string; Icon: (p: { className?: string }) => JSX.Element; circle: string }[] = []
  const pendingResets = passwordResets.filter((r) => r.status === 'pending').length
  if (pendingResets > 0)
    tasks.push({ label: `${pendingResets} password reset request${pendingResets === 1 ? '' : 's'} waiting`, tab: 'password-resets', due: 'Today', Icon: IconKey, circle: 'bg-amber-100 text-amber-600' })
  if (approvals.length > 0)
    tasks.push({ label: `Review ${approvals.length} pending message approval${approvals.length === 1 ? '' : 's'}`, tab: 'approvals', due: 'Today', Icon: IconFlag, circle: 'bg-amber-100 text-amber-600' })
  if (pendingSessions > 0)
    tasks.push({ label: `${pendingSessions} session${pendingSessions === 1 ? '' : 's'} awaiting acceptance`, tab: 'sessions', due: 'Today', Icon: IconCalendar, circle: 'bg-sky-100 text-sky-600' })
  if (openReports !== null && openReports > 0)
    tasks.push({ label: `${openReports} user report${openReports === 1 ? '' : 's'} to resolve`, tab: 'reports', due: 'Today', Icon: IconChart, circle: 'bg-rose-100 text-rose-600' })
  if (newUsersWeek > 0)
    tasks.push({ label: `${newUsersWeek} new user${newUsersWeek === 1 ? '' : 's'} joined this week`, tab: 'users', due: 'This week', Icon: IconUsers, circle: 'bg-violet-100 text-violet-600' })

  if (loading && !stats) {
    return <p className="text-sm text-[var(--adm-text-dim)]">Loading dashboard…</p>
  }

  return (
    <div className="space-y-4">
      {/* Round 8: password reset requests need an admin — surface them
          at the top of the dashboard, not buried in a tab. */}
      {pendingResets > 0 && (
        <button
          onClick={() => onTabChange('password-resets')}
          className="flex w-full items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-left shadow-sm transition hover:bg-amber-100/70"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600">
            <IconKey className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-amber-900">
              {pendingResets} student{pendingResets === 1 ? '' : 's'} forgot their password
            </span>
            <span className="block text-xs text-amber-700">Generate a temporary password and share it with them — open the Password Resets queue.</span>
          </span>
          <span className="shrink-0 text-sm font-bold text-amber-800">Review →</span>
        </button>
      )}
      {/* Stat cards — CRM style: icon circle + big number + trend chip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            value: stats?.total_users ?? 0,
            label: 'Total users',
            sub: `${stats?.total_students ?? 0} students`,
            Icon: IconUsers,
            circle: 'bg-violet-100 text-violet-600',
            trend: <TrendChip delta={usersDelta} versus="vs last month" />,
          },
          {
            value: stats?.total_sessions ?? 0,
            label: 'Total sessions',
            sub: `${stats?.sessions_completed ?? 0} completed`,
            Icon: IconCalendar,
            circle: 'bg-sky-100 text-sky-600',
            trend: <TrendChip delta={sessionsDelta} versus="vs last week" />,
          },
          {
            value: approvals.length,
            label: 'Pending approvals',
            sub: 'Waiting for review',
            Icon: IconFlag,
            circle: 'bg-amber-100 text-amber-600',
            trend:
              approvals.length > 0 ? (
                <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 ring-1 ring-inset ring-amber-200">Needs action</span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200">Clear</span>
              ),
          },
          {
            value: stats?.average_trust_score ?? 0,
            label: 'Avg trust score',
            sub: 'Out of 100',
            Icon: IconStar,
            circle: 'bg-emerald-100 text-emerald-600',
            trend: null,
          },
        ].map((s) => (
          <div key={s.label} className="card flex items-start gap-3 p-4">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${s.circle}`}>
              <s.Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="text-2xl font-extrabold leading-none tracking-tight text-[var(--adm-text)]">{s.value}</div>
              <div className="mt-1 text-[11px] font-bold uppercase tracking-wider text-[var(--adm-text-faint)]">{s.label}</div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[var(--adm-text-dim)]">{s.sub}</span>
                {s.trend}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="text-base font-extrabold tracking-tight text-[var(--adm-text)]">Session Pipeline</h3>
          <p className="mt-0.5 text-xs text-[var(--adm-text-faint)]">Booked → accepted → completed, from live session data.</p>
          {stats && stats.total_sessions > 0 ? (
            <div className="mt-4">
              <Funnel stages={funnelStages} />
            </div>
          ) : (
            <p className="mt-4 text-sm text-[var(--adm-text-dim)]">No sessions booked yet — the funnel fills in once students start swapping.</p>
          )}
        </div>
        <div className="card p-5">
          <h3 className="text-base font-extrabold tracking-tight text-[var(--adm-text)]">User Growth</h3>
          <p className="mt-0.5 text-xs text-[var(--adm-text-faint)]">New signups per month, last 6 months.</p>
          {analytics ? (
            <div className="mt-4">
              <AreaChart points={analytics.users_per_month.map((m) => ({ label: m.month, value: m.count }))} />
            </div>
          ) : (
            <p className="mt-4 text-sm text-[var(--adm-text-dim)]">Loading growth data…</p>
          )}
        </div>
        <div className="card p-5">
          <h3 className="text-base font-extrabold tracking-tight text-[var(--adm-text)]">Sessions by Status</h3>
          <p className="mt-0.5 text-xs text-[var(--adm-text-faint)]">Where every booked session stands right now.</p>
          <div className="mt-4">
            <Donut segments={donutSegments} />
          </div>
        </div>
        <div className="card p-5">
          <h3 className="text-base font-extrabold tracking-tight text-[var(--adm-text)]">Top Skills Taught</h3>
          <p className="mt-0.5 text-xs text-[var(--adm-text-faint)]">Most-offered teaching skills across all users.</p>
          {topSkills.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--adm-text-dim)]">No teaching skills listed yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {topSkills.map(([skill, n]) => (
                <li key={skill}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-medium text-[var(--adm-text-dim)]">{skill}</span>
                    <span className="shrink-0 text-xs text-[var(--adm-text-faint)]">
                      {n} · {Math.round((n / topSkillMax) * 100)}%
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-violet-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-purple-500"
                      style={{ width: `${Math.max(4, (n / topSkillMax) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Tables row */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-extrabold tracking-tight text-[var(--adm-text)]">Recent Users</h3>
            <button onClick={() => onTabChange('users')} className="text-sm font-semibold text-[var(--adm-accent-text)] hover:underline">
              View all →
            </button>
          </div>
          {recentUsers.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--adm-text-dim)]">No users yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--adm-border)]">
              {recentUsers.map((u) => (
                <li key={u.user.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <Avatar user={u.user} color={u.avatar_color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--adm-text)]">
                      {displayName(u.user)}
                      {Date.now() - new Date(u.date_joined).getTime() < 7 * 24 * 60 * 60 * 1000 && (
                        <span className="ml-2 rounded-full bg-[var(--adm-accent-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--adm-accent-text)] ring-1 ring-inset ring-[var(--adm-accent-ring)]">New</span>
                      )}
                    </p>
                    <p className="truncate text-xs text-[var(--adm-text-dim)]">
                      @{u.user.username} · {formatLocation(u) || 'No location'} · ★ {u.trust_score}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                      u.is_active
                        ? 'bg-[var(--adm-accent-soft)] text-[var(--adm-accent-text)] ring-[var(--adm-accent-ring)]'
                        : 'bg-red-50 text-red-700 ring-red-200'
                    }`}
                  >
                    {u.is_active ? 'Active' : 'Inactive'}
                  </span>
                  <button onClick={() => onViewUser(u.user.id)} className="btn-admin-secondary shrink-0 px-3 py-1.5 text-xs">
                    View
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-extrabold tracking-tight text-[var(--adm-text)]">Pending Approvals</h3>
            <button onClick={() => onTabChange('approvals')} className="text-sm font-semibold text-[var(--adm-accent-text)] hover:underline">
              Open queue →
            </button>
          </div>
          {approvals.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--adm-text-dim)]">No messages waiting for approval.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--adm-border)]">
              {approvals.slice(0, 5).map((m) => (
                <li key={m.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--adm-text)]">
                      {displayName(m.sender)} → {displayName(m.recipient)}
                    </p>
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700 ring-1 ring-inset ring-amber-200">
                      {m.flag_reason ? `Flagged: ${m.flag_reason}` : 'Flagged'}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 break-words text-sm leading-snug text-[var(--adm-text-dim)]">{m.body}</p>
                  <div className="mt-2 flex gap-2">
                    <button onClick={() => onDecideApproval(m, true)} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
                      Approve
                    </button>
                    <button onClick={() => onDecideApproval(m, false)} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700">
                      Reject
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Upcoming tasks — real action items, each jumping to its tab */}
      <div className="card p-5">
        <h3 className="text-base font-extrabold tracking-tight text-[var(--adm-text)]">Upcoming Tasks</h3>
        <p className="mt-0.5 text-xs text-[var(--adm-text-faint)]">Things that need an admin — tap one to jump straight there.</p>
        {tasks.length === 0 ? (
          <p className="mt-3 text-sm font-medium text-emerald-700">All caught up — nothing needs your attention.</p>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--adm-border)]">
            {tasks.map((t) => (
              <li key={t.label}>
                <button onClick={() => onTabChange(t.tab)} className="flex w-full items-center gap-3 py-2.5 text-left transition hover:opacity-80">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${t.circle}`}>
                    <t.Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--adm-text)]">{t.label}</span>
                  <span className="shrink-0 rounded-full bg-[var(--adm-accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--adm-accent-text)] ring-1 ring-inset ring-[var(--adm-accent-ring)]">
                    {t.due}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
