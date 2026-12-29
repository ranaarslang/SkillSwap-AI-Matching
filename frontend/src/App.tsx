import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import AuthScreen from './components/AuthScreen'
import ProfilePanel from './components/ProfilePanel'
import Dashboard from './components/Dashboard'
import ChatHub from './components/ChatHub'
import SupportChat from './components/SupportChat'
import FeedbackHub from './components/FeedbackHub'
import AdminPanel from './components/AdminPanel'
import type { AdminTab } from './components/AdminPanel'
import AnnouncementsBanner from './components/AnnouncementsBanner'
import ProfileModal from './components/ProfileModal'
import CallView from './components/CallView'
import { CallManager } from './call'
import type { CallState } from './call'
import { Avatar, IconBell, IconBook, IconCalendar, IconChart, IconChat, IconCheckSquare, IconDownload, IconFlag, IconGrid, IconKey, IconList, IconLogout, IconMegaphone, IconSearch, IconSettings, IconShield, IconSpark, IconStar, IconTrendingUp, IconUser, IconUsers, LogoMark, useCountUp, useMouse3D } from './components/ui'
import {
  api,
  ApiError,
  ChatSocket,
  ACCESS_KEY,
  USER_KEY,
  clearAuth,
  displayName,
  getAccessToken,
} from './api'
import type { ChatMessage, Conversation, MatchProfile, Profile, SessionItem, User, WsStatus } from './api'

type Tab = 'profile' | 'dashboard' | 'chat' | 'feedback' | 'support' | 'admin'

type TabDef = { id: Tab; label: string; short: string; Icon: (p: { className?: string }) => JSX.Element }

const TABS: TabDef[] = [
  { id: 'profile', label: 'Create Your Skill Account', short: 'Account', Icon: IconUser },
  { id: 'dashboard', label: 'AI Match Dashboard', short: 'Matches', Icon: IconSpark },
  { id: 'chat', label: 'Chat & Scheduler Hub', short: 'Chat', Icon: IconChat },
  { id: 'feedback', label: 'Session Feedback Hub', short: 'Feedback', Icon: IconStar },
]

const ADMIN_TAB: TabDef = { id: 'admin', label: 'Admin Panel', short: 'Admin', Icon: IconShield }

/** Student sidebar — faithful replica of the school-dashboard reference
 * (user screenshot 2026-12-07): full-height dark navy sidebar, small-caps
 * group headers, icon rows, bright-blue active pill, green for a positive
 * action, red for log out. Every item is a real destination — no dead
 * buttons. The same content renders in the desktop sidebar and in the
 * phone drawer. */
type StudentNavItem = {
  id: string
  label: string
  Icon: (p: { className?: string }) => JSX.Element
  onClick: () => void
  active?: boolean
  accent?: 'green' | 'red'
  badge?: number
}

type StudentNavGroup = { heading: string; items: StudentNavItem[] }

function StudentSidebarContent({
  groups,
  searchQuery,
  onSearchChange,
  onSearchCommit,
  searchRef,
  user,
  profile,
  onBrandClick,
  onUserCardClick,
  afterNavigate,
}: {
  groups: StudentNavGroup[]
  searchQuery: string
  onSearchChange: (v: string) => void
  onSearchCommit?: () => void
  searchRef?: (el: HTMLInputElement | null) => void
  user: User
  profile: Profile | null
  onBrandClick: () => void
  onUserCardClick: () => void
  afterNavigate?: () => void
}) {
  return (
    <>
      {/* Brand — the reference's gold "★ Student Report" line, as our own
          lockup: Option B logo + exact product name, gold eyebrow. */}
      <button onClick={() => { onBrandClick(); afterNavigate?.() }} className="flex w-full items-center gap-3 px-4 pb-3 pt-4 text-left" aria-label="Skill Swap Platform with AI Matching — go to dashboard">
        <LogoMark className="h-10 w-10 ring-1 ring-white/20" />
        <span className="leading-tight">
          <span className="block text-[15px] font-extrabold tracking-tight text-white">Skill Swap Platform</span>
          <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">with AI Matching</span>
        </span>
      </button>
      {/* Search lives in the sidebar (there is no top bar in the
          reference): it filters matches and runs the live directory
          search, exactly like the old navbar search did. */}
      <div className="px-3 pb-3">
        <div className="relative">
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchRef}
            type="search"
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value)
              if (e.target.value.trim().length >= 2) onSearchCommit?.()
            }}
            placeholder="Search people, skills…"
            aria-label="Search matches"
            className="w-full rounded-lg border border-white/10 bg-white/10 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-400 focus:border-blue-400/60 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
        </div>
      </div>
      <div className="flex-1 space-y-4 px-3 pb-4">
        {groups.map((g) => (
          <div key={g.heading}>
            <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">{g.heading}</p>
            <ul className="space-y-0.5">
              {g.items.map((item) => (
                <li key={item.id}>
                  <button
                    onClick={() => { item.onClick(); afterNavigate?.() }}
                    aria-current={item.active ? 'page' : undefined}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                      item.active
                        ? 'bg-blue-600 text-white shadow-md nav-3d-active'
                        : item.accent === 'green'
                          ? 'text-green-400 hover:bg-white/5 hover:text-green-300'
                          : item.accent === 'red'
                            ? 'text-red-400 hover:bg-red-500/10 hover:text-red-300'
                            : 'text-slate-200 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <item.Icon className="h-[18px] w-[18px] shrink-0" />
                    <span className="min-w-0 flex-1">{item.label}</span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white">{item.badge}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {/* User card pinned at the bottom (tap → your skill account). */}
      <div className="border-t border-white/10 px-4 py-3">
        <button onClick={() => { onUserCardClick(); afterNavigate?.() }} className="flex w-full items-center gap-3 rounded-lg text-left transition hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400" aria-label="Open your skill account">
          <Avatar user={user} color={profile?.avatar_color} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold text-white">{displayName(user)}</span>
            <span className="block truncate text-xs text-slate-400">{user.email}</span>
            {profile && (
              <span className="mt-0.5 block text-xs font-semibold text-slate-400">
                <span className="text-amber-400">★</span> {profile.trust_score} trust{profile.verified_badge ? ' · ✓ Verified' : ''}
              </span>
            )}
          </span>
        </button>
        {profile && (
          <div className="mt-2">
            <div className="flex justify-between text-[11px] font-semibold text-slate-500">
              <span>Trust score</span>
              <span className="text-slate-300">{profile.trust_score} / 100</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500 transition-all"
                style={{ width: `${Math.max(4, Math.min(100, profile.trust_score))}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </>
  )
}

const ADMIN_SIDEBAR_GROUPS: { heading: string; items: { id: AdminTab; label: string; Icon: (p: { className?: string }) => JSX.Element }[] }[] = [
  {
    heading: 'Console',
    items: [
      { id: 'dashboard', label: 'Dashboard', Icon: IconGrid },
      { id: 'users', label: 'Users', Icon: IconUsers },
      { id: 'sessions', label: 'Sessions', Icon: IconCalendar },
      { id: 'reviews', label: 'Reviews', Icon: IconStar },
      { id: 'approvals', label: 'Approvals', Icon: IconFlag },
      { id: 'password-resets', label: 'Password Resets', Icon: IconKey },
      { id: 'support', label: 'Support Inbox', Icon: IconShield },
    ],
  },
  {
    heading: 'Manage',
    items: [
      { id: 'reports', label: 'Reports', Icon: IconChart },
      { id: 'skills', label: 'Skills', Icon: IconBook },
      { id: 'analytics', label: 'Analytics', Icon: IconTrendingUp },
      { id: 'announcements', label: 'Announcements', Icon: IconMegaphone },
    ],
  },
  {
    heading: 'System',
    items: [
      { id: 'audit', label: 'Audit log', Icon: IconList },
      { id: 'export', label: 'Export', Icon: IconDownload },
    ],
  },
]

export default function App() {
  useMouse3D()
  const [user, setUser] = useState<User | null>(() => {
    try {
      const raw = localStorage.getItem(USER_KEY)
      return raw ? (JSON.parse(raw) as User) : null
    } catch {
      return null
    }
  })
  const [authed, setAuthed] = useState<boolean>(() => !!getAccessToken())
  const [adminLogin, setAdminLogin] = useState<boolean>(() => window.location.hash === '#/admin-login')
  const [tab, setTab] = useState<Tab>('dashboard')
  // Which sidebar entry owns the highlight when two entries share one tab
  // (Chat & Scheduler Hub and My Sessions both open the chat tab).
  const [navFocus, setNavFocus] = useState<string | null>(null)
  const goTab = (t: Tab) => { setNavFocus(null); setTab(t) }
  const [searchQuery, setSearchQuery] = useState('')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [matches, setMatches] = useState<MatchProfile[]>([])
  const [community, setCommunity] = useState<MatchProfile[]>([])
  const [sessions, setSessions] = useState<SessionItem[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedPeer, setSelectedPeer] = useState<User | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [messagesError, setMessagesError] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [wsStatus, setWsStatus] = useState<WsStatus>('offline')
  const [toast, setToast] = useState('')
  // An admin message arriving while the student is anywhere else in the
  // app must be unmissable: a full-width banner with the message text
  // and an "Open chat" button (not a toast that fades away).
  const [adminNotice, setAdminNotice] = useState<ChatMessage | null>(null)
  const [viewingProfile, setViewingProfile] = useState<{ profile: Profile; isMatch: boolean; hideScore?: boolean } | null>(null)
  const [feedbackPreselect, setFeedbackPreselect] = useState<number | null>(null)
  const socketRef = useRef<ChatSocket | null>(null)
  const selectedPeerRef = useRef<User | null>(null)
  selectedPeerRef.current = selectedPeer
  const callManagerRef = useRef<CallManager | null>(null)
  const [callState, setCallState] = useState<CallState | null>(null)
  // Header account menu: the ONLY Log out / Settings entry reachable on
  // phones — the desktop sidebar (and its Log out button) is hidden
  // below the md breakpoint, so the header chip must open a real tap
  // menu on every width.
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const profileMenuRef = useRef<HTMLDivElement | null>(null)
  // Student sidebar drawer (phones only — the desktop sidebar is always
  // visible; the reference is a desktop layout, so the drawer is the
  // phone equivalent of the same sidebar).
  const [studentDrawerOpen, setStudentDrawerOpen] = useState(false)
  // "Find People" focuses the desktop sidebar search after navigating.
  const desktopSearchRef = useRef<HTMLInputElement | null>(null)
  const focusSidebarSearch = useCallback(() => {
    setTab('dashboard')
    window.setTimeout(() => desktopSearchRef.current?.focus(), 60)
  }, [])

  const loadAll = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const [p, m, c, s, conv] = await Promise.all([
        api.getMyProfile(),
        api.getMatches(),
        api.getCommunity(),
        api.getSessions(),
        api.getConversations(),
      ])
      setProfile(p)
      setMatches(m)
      setCommunity(c)
      setSessions(s)
      setConversations(conv)
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.detail : 'Could not load your data.')
    } finally {
      setLoading(false)
    }
  }, [])

  const refreshMatches = useCallback(async () => {
    try {
      const [m, c] = await Promise.all([api.getMatches(), api.getCommunity()])
      setMatches(m)
      setCommunity(c)
    } catch {
      /* keep old lists; error shown on full load */
    }
  }, [])

  const refreshSessions = useCallback(async () => {
    try {
      setSessions(await api.getSessions())
    } catch {
      /* keep old list; error shown on full load */
    }
  }, [])

  const refreshConversations = useCallback(async () => {
    try {
      setConversations(await api.getConversations())
    } catch {
      /* keep old list */
    }
  }, [])

  const doLogout = useCallback(() => {
    callManagerRef.current?.endCall()
    callManagerRef.current = null
    setCallState(null)
    setAdminNotice(null)
    socketRef.current?.close()
    clearAuth()
    setUser(null)
    setAuthed(false)
    // Leaving the admin login page returns to the normal student login.
    if (window.location.hash === '#/admin-login') window.location.hash = ''
    setAdminLogin(false)
    setProfile(null)
    setMatches([])
    setCommunity([])
    setSessions([])
    setConversations([])
    setSelectedPeer(null)
    setMessages([])
    setViewingProfile(null)
    setFeedbackPreselect(null)
    setTab('dashboard')
  }, [])

  // Route back to login when the API client gives up on refresh (401).
  useEffect(() => {
    const onUnauthorized = () => doLogout()
    window.addEventListener('skillswap:unauthorized', onUnauthorized)
    return () => window.removeEventListener('skillswap:unauthorized', onUnauthorized)
  }, [doLogout])

  // Account menu: close on outside tap/click or Escape. Touch only —
  // never hover — so it works the same on phones and desktop.
  useEffect(() => {
    if (!profileMenuOpen) return
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('touchstart', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('touchstart', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [profileMenuOpen])

  // The menu is a navigation control: leaving the tab closes it.
  useEffect(() => {
    setProfileMenuOpen(false)
  }, [tab])

  // Dedicated admin login lives at #/admin-login (no signup there).
  useEffect(() => {
    const onHash = () => setAdminLogin(window.location.hash === '#/admin-login')
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Load data + open the live-chat socket after login
  useEffect(() => {
    if (!authed) return
    loadAll()
    const socket = new ChatSocket()
    socketRef.current = socket
    socket.onStatus = (s) => setWsStatus(s)
    // In-app video calls: the manager owns the WebRTC peer connection;
    // the socket carries only the signaling frames.
    if (user) {
      const manager = new CallManager(socketRef, user)
      manager.onChange = setCallState
      callManagerRef.current = manager
      socket.onCallEvent = (ev) => {
        void manager.handleEvent(ev)
      }
    }
    socket.onMessage = (msg) => {
      const peer = selectedPeerRef.current
      if (peer && (msg.sender.id === peer.id || msg.recipient.id === peer.id)) {
        // Replace in place when the id already exists: an admin approval
        // re-broadcasts a held message with the SAME id, and the sender's
        // bubble must flip from "waiting" to normal.
        setMessages((prev) => {
          const i = prev.findIndex((m) => m.id === msg.id)
          if (i === -1) return [...prev, msg]
          const next = [...prev]
          next[i] = msg
          return next
        })
      }
      // An admin message to this user (not our own echo, not the thread
      // already open on screen) gets the prominent banner, so an admin
      // reaching out is never missed in another tab.
      if (msg.sender.is_staff && !msg.is_mine && (!peer || msg.sender.id !== peer.id)) {
        setAdminNotice(msg)
      }
      refreshConversations()
    }
    socket.onReconnect = () => {
      // Reconnect: reload history from the REST API so nothing is missed.
      const peer = selectedPeerRef.current
      if (peer) {
        api.getMessages(peer.id).then(setMessages).catch(() => undefined)
      }
      refreshConversations()
    }
    socket.connect()
    return () => {
      socket.close()
      socketRef.current = null
    }
  }, [authed, loadAll, refreshConversations])

  function handleAuthed(u: User, opts?: { adminLogin?: boolean }) {
    setUser(u)
    setAuthed(true)
    // Staff signing in through the dedicated admin login page land
    // straight on the Admin Panel; everyone else lands on the dashboard.
    setTab(opts?.adminLogin && u.is_staff ? 'admin' : 'dashboard')
  }

  async function handleLogout() {
    try {
      await api.logout()
    } catch {
      /* token may already be invalid — still log out locally */
    }
    doLogout()
  }

  // Account-menu actions: every one closes the menu first.
  function openProfileTab() {
    setProfileMenuOpen(false)
    setTab('profile')
  }

  function openChangePassword() {
    setProfileMenuOpen(false)
    setTab('profile')
    // ProfilePanel mounts on the tab switch; bring its Change Password
    // card into view once it exists, and move focus to its heading.
    window.setTimeout(() => {
      const card = document.getElementById('change-password')
      card?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      const heading = card?.querySelector('h2')
      if (heading instanceof HTMLElement) heading.focus({ preventScroll: true })
    }, 100)
  }

  function backToStudentApp() {
    setProfileMenuOpen(false)
    setTab('dashboard')
  }

  function logoutFromMenu() {
    setProfileMenuOpen(false)
    void handleLogout()
  }

  async function selectPeer(peer: User | null) {
    setSelectedPeer(peer)
    setMessages([])
    setMessagesError('')
    if (!peer) return
    setMessagesLoading(true)
    try {
      setMessages(await api.getMessages(peer.id))
    } catch (err) {
      setMessagesError(err instanceof ApiError ? err.detail : 'Could not load messages.')
    } finally {
      setMessagesLoading(false)
    }
  }

  function openChatWith(peerProfile: Profile) {
    setViewingProfile(null)
    setSelectedPeer(peerProfile.user)
    setTab('chat')
    selectPeer(peerProfile.user)
  }

  // REST is the single send path: POST /api/messages/ already saves the
  // row AND broadcasts it live to the peer (and echoes it to us via the
  // socket). Re-sending the body over the socket here used to save a
  // SECOND row and show the message twice — do not re-add a WS send.
  function handleSent(msg: ChatMessage) {
    // Replace in place when the id already exists (see onMessage above —
    // an admin approval re-broadcasts a held message with the same id).
    setMessages((prev) => {
      const i = prev.findIndex((m) => m.id === msg.id)
      if (i === -1) return [...prev, msg]
      const next = [...prev]
      next[i] = msg
      return next
    })
  }

  function handleSearchChange(v: string) {
    setSearchQuery(v)
    if (v && tab !== 'dashboard') setTab('dashboard')
  }

  const peerProfiles = useMemo(() => {
    const map = new Map<number, MatchProfile>()
    ;[...matches, ...community].forEach((p) => map.set(p.user.id, p))
    return map
  }, [matches, community])

  const unreadTotal = conversations.reduce((n, c) => n + c.unread_count, 0)

  // Staff users get the Admin entry; everyone else never sees it.
  const visibleTabs: TabDef[] = user?.is_staff ? [...TABS, ADMIN_TAB] : TABS

  // Student sidebar groups — the reference's grouped nav, with SkillSwap's
  // own destinations. Every item navigates somewhere real: the four tabs,
  // Find People (dashboard + focus the sidebar search), My Sessions (the
  // sessions list inside the Chat Hub), Change Password and Log out — plus,
  // for staff users only, Admin Console (the way back from the student
  // view; see the Account group below).
  const studentNavGroups: StudentNavGroup[] = [
    {
      heading: 'Dashboard',
      items: [
        { id: 'dashboard', label: 'AI Match Dashboard', Icon: IconSpark, onClick: () => goTab('dashboard'), active: tab === 'dashboard' },
        { id: 'profile', label: 'My Skill Account', Icon: IconUser, onClick: () => goTab('profile'), active: tab === 'profile' },
      ],
    },
    {
      heading: 'Connect',
      items: [
        { id: 'chat', label: 'Chat & Scheduler Hub', Icon: IconChat, onClick: () => goTab('chat'), active: tab === 'chat' && navFocus !== 'sessions', badge: unreadTotal },
        { id: 'find', label: 'Find People', Icon: IconSearch, onClick: focusSidebarSearch, accent: 'green' },
        { id: 'support', label: 'Chat with Admin', Icon: IconShield, onClick: () => goTab('support'), active: tab === 'support' },
      ],
    },
    {
      heading: 'Grow',
      items: [
        { id: 'feedback', label: 'Session Feedback Hub', Icon: IconStar, onClick: () => goTab('feedback'), active: tab === 'feedback' },
        { id: 'sessions', label: 'My Sessions', Icon: IconCalendar, active: tab === 'chat' && navFocus === 'sessions', onClick: () => {
          setTab('chat')
          setNavFocus('sessions')
          window.setTimeout(() => document.getElementById('my-sessions')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350)
        } },
      ],
    },
    {
      heading: 'Account',
      items: [
        // Staff only: the way back to the Admin Console from the student
        // view. Before this, the staff "Admin" entry existed ONLY in the
        // mobile-only bottom nav (visibleTabs), so on desktop an admin
        // who used "Back to student app" had no way back — a dead end
        // (the student view has no top header to carry a switcher).
        // Non-staff students never see this row.
        ...(user?.is_staff
          ? [{ id: 'admin', label: 'Admin Console', Icon: IconShield, onClick: () => goTab('admin'), active: tab === 'admin' } as StudentNavItem]
          : []),
        { id: 'change-password', label: 'Change Password', Icon: IconKey, onClick: openChangePassword },
        { id: 'logout', label: 'Log out', Icon: IconLogout, onClick: () => void handleLogout(), accent: 'red' },
      ],
    },
  ]
  const studentSidebarProps = {
    groups: studentNavGroups,
    searchQuery,
    onSearchChange: handleSearchChange,
    searchRef: (el: HTMLInputElement | null) => { desktopSearchRef.current = el },
    user: user as User,
    profile,
    onBrandClick: () => setTab('dashboard'),
    onUserCardClick: () => setTab('profile'),
  }

  // The admin area is a different product surface — the CRM Dashboard
  // look the user picked (2026-12-07): purple/violet accents on a
  // light lavender canvas with a dark navy sidebar, so it can never be
  // mistaken for the student app. The old three-theme picker (gold /
  // emerald / copper) was rejected by the user and is gone; there is
  // one admin look now.
  const isAdminView = tab === 'admin' && !!user?.is_staff
  // Admin section navigation lives here (not inside AdminPanel) so the
  // desktop sidebar can list the sections like the CRM reference —
  // Dashboard, Users, Sessions, Reviews, Approvals, Reports, Skills,
  // Analytics, Announcements, Audit log, Export. AdminPanel renders
  // the same sections from this controlled tab; on phones the sidebar
  // is hidden and AdminPanel's own tab bar takes over.
  const [adminTab, setAdminTab] = useState<AdminTab>('dashboard')
  // Admin header search (CRM top bar): typing here jumps to the Users
  // tab and filters it; AdminPanel applies the query via externalSearch.
  const [adminSearch, setAdminSearch] = useState('')
  // Notification bell: live count of admin announcements.
  const [announcementCount, setAnnouncementCount] = useState(0)
  useEffect(() => {
    if (!isAdminView) return
    api.getAdminAnnouncements().then((a) => setAnnouncementCount(a.length)).catch(() => undefined)
  }, [isAdminView])
  // Round 12: KPI numbers count up on every tab/page entry.
  useCountUp(`${tab}-${adminTab}-${isAdminView}`)

  const menuItemCls = `flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold focus:outline-none ${
    isAdminView ? 'hover:bg-violet-50 focus:bg-violet-50' : 'hover:bg-slate-100 focus:bg-slate-100'
  }`
  const menuLogoutCls = `flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold focus:outline-none ${
    isAdminView ? 'text-red-600 hover:bg-red-50 focus:bg-red-50' : 'text-red-600 hover:bg-red-50 focus:bg-red-50'
  }`

  if (!authed || !user) {
    return <AuthScreen variant={adminLogin ? 'admin' : undefined} onAuthed={handleAuthed} />
  }

  return (
    <div
      className={`min-h-screen ${isAdminView ? 'bg-[var(--adm-bg)] text-[var(--adm-text)]' : 'bg-[#edf1f7]'}`}
      data-admin-theme={isAdminView ? 'crm' : undefined}
      style={isAdminView ? { backgroundImage: 'var(--adm-glow)' } : undefined}
    >
      {/* Top bar — admin console only. The student view has NO top bar
          in the reference design (sidebar + content only); on phones a
          slim dark bar with a hamburger opens the same sidebar as a
          drawer. */}
      {isAdminView ? (
        <header className="sticky top-0 z-40 border-b border-[var(--adm-border)] bg-[var(--adm-bg)]/95 shadow-[0_1px_12px_rgba(30,27,75,0.08)] backdrop-blur">
          <div className="relative mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
            <button onClick={() => setTab('dashboard')} className="flex shrink-0 items-center gap-2.5 text-left" aria-label="Admin Console — back to student app">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--adm-btn-from)] to-[var(--adm-btn-to)] text-white shadow-lg">
                <IconShield className="h-5 w-5" />
              </span>
              <span className="leading-tight">
                <span className="block text-[15px] font-extrabold tracking-tight text-[var(--adm-text)]">Admin Console</span>
                <span className="block text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--adm-accent)]">Skill Swap Platform</span>
              </span>
            </button>
          {isAdminView && (
            <>
              <form
                className="relative min-w-[180px] flex-1 sm:mx-4 sm:max-w-md"
                onSubmit={(e) => {
                  e.preventDefault()
                  setAdminTab('users')
                }}
              >
                <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--adm-text-faint)]" />
                <input
                  type="search"
                  value={adminSearch}
                  onChange={(e) => {
                    setAdminSearch(e.target.value)
                    if (adminTab !== 'users') setAdminTab('users')
                  }}
                  placeholder="Search users, sessions…"
                  aria-label="Search admin"
                  className="w-full rounded-full border border-[var(--adm-border-strong)] bg-white py-2 pl-10 pr-4 text-sm text-[var(--adm-text)] shadow-sm placeholder:text-[var(--adm-text-faint)] focus:border-violet-400 focus:outline-none focus:ring-4 focus:ring-violet-500/15"
                />
              </form>
              <button
                type="button"
                onClick={() => setAdminTab('announcements')}
                aria-label={`Notifications — ${announcementCount} announcements`}
                title="Announcements"
                className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--adm-border-strong)] bg-white text-[var(--adm-text-dim)] shadow-sm transition hover:text-[var(--adm-accent-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
              >
                <IconBell className="h-5 w-5" />
                {announcementCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{announcementCount}</span>
                )}
              </button>
            </>
          )}
          {/* Admin header account menu (tap menu — the admin console has
              no sidebar account section on phones). */}
          <div ref={profileMenuRef} className="relative ml-auto flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((o) => !o)}
              aria-haspopup="menu"
              aria-expanded={profileMenuOpen}
              aria-label="Account menu"
              className="flex cursor-pointer items-center gap-2 rounded-full border border-[var(--adm-border)] bg-[var(--adm-surface)] py-1 pl-1 pr-2.5 shadow-sm transition hover:bg-violet-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--adm-accent)]"
            >
              <Avatar user={user} color={profile?.avatar_color} size="sm" />
              <span className="hidden text-sm font-semibold text-[var(--adm-text)] sm:block">{displayName(user)}</span>
              <span className="hidden rounded-full bg-[var(--adm-accent-soft)] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--adm-accent-text)] ring-1 ring-inset ring-[var(--adm-accent-ring)] sm:block">
                Staff
              </span>
              <span aria-hidden className="text-[10px] text-[var(--adm-text-dim)]">▾</span>
            </button>
            {profileMenuOpen && (
              <div
                role="menu"
                aria-label="Account menu"
                className="absolute right-0 top-full z-50 mt-2 w-56 max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl border border-[var(--adm-border)] bg-white py-1.5 text-[var(--adm-text-dim)] shadow-xl"
              >
                <div className="border-b border-[var(--adm-border)] px-3.5 py-2.5">
                  <p className="truncate text-sm font-bold text-[var(--adm-text)]">{displayName(user)}</p>
                  <p className="truncate text-xs text-[var(--adm-text-dim)]">{user.email}</p>
                </div>
                <button type="button" role="menuitem" onClick={backToStudentApp} className={menuItemCls}>
                  <span aria-hidden>←</span> Back to student app
                </button>
                <button type="button" role="menuitem" onClick={openProfileTab} className={menuItemCls}>
                  <IconUser className="h-4 w-4 shrink-0" /> Profile / Settings
                </button>
                <button type="button" role="menuitem" onClick={openChangePassword} className={menuItemCls}>
                  <IconShield className="h-4 w-4 shrink-0" /> Change Password
                </button>
                <div className="my-1 border-t border-[var(--adm-border)]" />
                <button type="button" role="menuitem" onClick={logoutFromMenu} className={menuLogoutCls}>
                  <IconLogout className="h-4 w-4 shrink-0" /> Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      ) : (
        /* Student phones: a slim dark bar (same navy as the sidebar) with
           a hamburger that opens the sidebar as a drawer. Desktop
           student view has no bar at all — sidebar + content only,
           exactly like the reference. */
        <div className="sidebar-3d sticky top-0 z-40 flex items-center gap-3 bg-[#0a0a2e] px-4 py-3 md:hidden">
          <button
            type="button"
            onClick={() => setStudentDrawerOpen(true)}
            aria-label="Open menu"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="h-5 w-5" aria-hidden>
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <button onClick={() => setTab('dashboard')} className="flex min-w-0 items-center gap-2.5 text-left" aria-label="Skill Swap Platform with AI Matching — go to dashboard">
            <LogoMark className="h-9 w-9 ring-1 ring-white/20" />
            <span className="leading-tight">
              <span className="block truncate text-[15px] font-extrabold tracking-tight text-white">Skill Swap Platform</span>
              <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">with AI Matching</span>
            </span>
          </button>
          {unreadTotal > 0 && (
            <button onClick={() => setTab('chat')} aria-label={`${unreadTotal} unread messages — open chat`} className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-500 text-white shadow-md">
              <IconChat className="h-5 w-5" />
            </button>
          )}
        </div>
      )}

      <div className={isAdminView ? 'mx-auto flex max-w-7xl gap-6 px-4 pb-24 pt-6 md:pb-10' : 'flex'}>
        {/* Left sidebar (desktop) — the admin console keeps its rounded
            card; the student sidebar is a full-height flush navy column,
            exactly like the reference screenshot (no rounding, no gap,
            brand + search + grouped nav + user card at the bottom). */}
        {isAdminView ? (
          <nav className="hidden w-64 shrink-0 md:block" aria-label="Main">
            <div className="sidebar-3d sticky top-[76px] overflow-hidden rounded-2xl bg-[#0a1230] shadow-xl ring-1 ring-white/10">
              <div className="space-y-5 px-3 py-4">
                {ADMIN_SIDEBAR_GROUPS.map((g) => (
                  <div key={g.heading}>
                    <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">{g.heading}</p>
                    <ul className="space-y-1">
                      {g.items.map((s) => (
                        <li key={s.id}>
                          <button
                            onClick={() => setAdminTab(s.id)}
                            aria-current={adminTab === s.id ? 'page' : undefined}
                            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                              adminTab === s.id
                                ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-md'
                                : 'text-slate-300 hover:bg-white/5 hover:text-white'
                            }`}
                          >
                            <s.Icon className="h-5 w-5 shrink-0" />
                            {s.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <div className="px-3 pb-4">
                <button
                  onClick={() => setTab('dashboard')}
                  className="flex w-full items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-sm font-semibold text-slate-200 shadow-sm transition-colors hover:bg-white/10 hover:text-white"
                >
                  ← Back to student app
                </button>
              </div>
              <div className="border-t border-white/10 p-4">
                <div className="flex items-center gap-3">
                  <Avatar user={user} color={profile?.avatar_color} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">{displayName(user)}</p>
                    <p className="truncate text-xs text-slate-400">{user.email}</p>
                    {profile && (
                      <p className="mt-0.5 text-xs font-semibold text-slate-400">
                        <span className="text-amber-400">★</span> {profile.trust_score} trust{profile.verified_badge ? ' · ✓ Verified' : ''}
                      </p>
                    )}
                  </div>
                </div>
                {profile && (
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] font-semibold text-slate-500">
                      <span>Trust score</span>
                      <span className="text-slate-300">{profile.trust_score} / 100</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-purple-500 transition-all"
                        style={{ width: `${Math.max(4, Math.min(100, profile.trust_score))}%` }}
                      />
                    </div>
                  </div>
                )}
                <button
                  onClick={handleLogout}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
                >
                  <IconLogout className="h-4 w-4" /> Log out
                </button>
              </div>
              <p className="px-4 pb-4 text-[11px] leading-relaxed text-slate-500">
                Admin Console — staff only. Every action here is an admin action.
              </p>
            </div>
          </nav>
        ) : (
          <nav className="hidden w-60 shrink-0 md:block" aria-label="Main">
            <div className="sidebar-3d sticky top-0 flex h-screen flex-col overflow-y-auto bg-[#0a0a2e]">
              <StudentSidebarContent {...studentSidebarProps} />
            </div>
          </nav>
        )}

        {/* Main content — admin keeps its console scope; the student
            main area is the reference's light canvas with section cards
            starting immediately (no page title — the bands carry the
            titles, exactly like the screenshot). */}
        <main key={`${tab}-${adminTab}`} className={`page-enter min-w-0 flex-1 ${isAdminView ? 'admin-console' : 'px-4 py-4 pb-24 md:px-5 md:py-5 md:pb-10'}`}>
          {/* Mobile admin: the desktop sidebar's "Back to student app"
              button is hidden below the md breakpoint, so without this
              there is no visible way back from the console on a phone. */}
          {isAdminView && (
            <button
              onClick={() => setTab('dashboard')}
              className="mb-4 inline-flex items-center gap-1.5 rounded-lg border border-[var(--adm-border-strong)] bg-[var(--adm-surface)] px-3 py-2 text-sm font-semibold text-[var(--adm-text)] md:hidden"
              aria-label="Back to student app"
            >
              ← Back to student app
            </button>
          )}
          {toast && (
            <div role="status" className="toast-pop mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
              {toast}
            </div>
          )}
          {/* Round 4: admin announcements — student views only. */}
          {!isAdminView && <AnnouncementsBanner />}
          {tab === 'profile' && (
            <ProfilePanel
              user={user}
              profile={profile}
              onSaved={(p) => {
                setProfile(p)
                setToast('Profile saved ✓ Loading your AI matches…')
                loadAll()
                setTab('dashboard')
              }}
            />
          )}
          {tab === 'dashboard' && (
            <Dashboard
              matches={matches}
              community={community}
              searchQuery={searchQuery}
              onClearSearch={() => setSearchQuery('')}
              onConnect={openChatWith}
              onViewProfile={(p) => setViewingProfile({ profile: p, isMatch: matches.some((m) => m.user.id === p.user.id), hideScore: false })}
              onViewDirectoryProfile={(p) => setViewingProfile({ profile: p, isMatch: false, hideScore: true })}
              sessionCount={sessions.length}
              loading={loading}
              error={loadError}
            />
          )}
          {tab === 'chat' && (
            <ChatHub
              conversations={conversations}
              peerProfiles={peerProfiles}
              selectedPeer={selectedPeer}
              messages={messages}
              messagesLoading={messagesLoading}
              messagesError={messagesError}
              wsStatus={wsStatus}
              currentUserId={user.id}
              sessions={sessions}
              onSelectPeer={selectPeer}
              onSent={handleSent}
              onRefreshConversations={refreshConversations}
              onSessionsChanged={refreshSessions}
              onRateSession={(s) => {
                setFeedbackPreselect(s.id)
                setTab('feedback')
              }}
              onStartCall={(peer) => callManagerRef.current?.startCall(peer)}
            />
          )}
          {tab === 'feedback' && (
            <FeedbackHub
              sessions={sessions}
              currentUserId={user.id}
              peerProfiles={peerProfiles}
              loading={loading}
              error={loadError}
              preselectSessionId={feedbackPreselect}
              onPreselectConsumed={() => setFeedbackPreselect(null)}
              onReviewed={refreshMatches}
            />
          )}
          {tab === 'support' && <SupportChat />}
          {tab === 'admin' && user.is_staff && (
            <AdminPanel
              currentUserId={user.id}
              tab={adminTab}
              onTabChange={setAdminTab}
              externalSearch={adminSearch}
              onMessage={openChatWith}
              onCall={(u) => void callManagerRef.current?.startCall(u)}
            />
          )}
        </main>
      </div>

      {/* Student sidebar drawer (phones only) — the same sidebar content
          as the desktop column; any navigation closes it. */}
      {!isAdminView && studentDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button aria-label="Close menu" onClick={() => setStudentDrawerOpen(false)} className="absolute inset-0 bg-slate-950/60" />
          <div className="sidebar-3d absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-[#0a0a2e] shadow-2xl">
            <div className="flex justify-end px-3 pt-3">
              <button
                type="button"
                onClick={() => setStudentDrawerOpen(false)}
                aria-label="Close menu"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                ✕
              </button>
            </div>
            <StudentSidebarContent
              {...studentSidebarProps}
              searchRef={undefined}
              onSearchCommit={() => setStudentDrawerOpen(false)}
              afterNavigate={() => setStudentDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Full profile modal */}
      {viewingProfile && (
        <ProfileModal
          profile={viewingProfile.profile}
          isMatch={viewingProfile.isMatch}
          hideScore={viewingProfile.hideScore}
          onClose={() => setViewingProfile(null)}
          onMessage={openChatWith}
          onCall={(p) => {
            setViewingProfile(null)
            void callManagerRef.current?.startCall(p.user)
          }}
          sessions={sessions}
          currentUserId={user.id}
          onRateSession={(s) => {
            setViewingProfile(null)
            setFeedbackPreselect(s.id)
            setTab('feedback')
          }}
        />
      )}

      {/* In-app video call overlay (rings on any tab) */}
      {callState && (
        <CallView
          call={callState}
          onAccept={() => void callManagerRef.current?.acceptCall()}
          onDecline={() => callManagerRef.current?.declineCall()}
          onEnd={() => callManagerRef.current?.endCall()}
          onToggleMute={() => callManagerRef.current?.toggleMute()}
          onToggleCamera={() => callManagerRef.current?.toggleCamera()}
          onToggleScreenShare={() => void callManagerRef.current?.toggleScreenShare()}
        />
      )}

      {/* Admin message banner — full-width, above everything (including
          the call overlay), with the message text and an Open chat
          button. Stays until dismissed or opened. */}
      {adminNotice && (
        <div
          role="alert"
          aria-label="Message from the admin"
          className="fixed inset-x-0 top-0 z-[60] border-b-2 border-amber-400 bg-slate-950/97 px-4 py-3 text-white shadow-2xl"
        >
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-3">
            <span className="shrink-0 rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-widest text-slate-950">
              🛡 Admin
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold leading-tight">
                {displayName(adminNotice.sender)} (Admin) messaged you
              </p>
              <p className="mt-0.5 break-words text-sm leading-snug text-slate-200">{adminNotice.body}</p>
            </div>
            <span className="flex shrink-0 gap-2">
              <button
                onClick={() => {
                  const sender = adminNotice.sender
                  setAdminNotice(null)
                  setTab('chat')
                  selectPeer(sender)
                }}
                className="rounded-full bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
              >
                Open chat
              </button>
              <button
                onClick={() => setAdminNotice(null)}
                aria-label="Dismiss admin message"
                className="rounded-full bg-white/10 px-3 py-2 text-sm font-bold text-white hover:bg-white/20"
              >
                ✕
              </button>
            </span>
          </div>
        </div>
      )}

      {/* Bottom nav (mobile) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0a1230]/95 shadow-[0_-4px_20px_rgba(2,6,23,0.5)] backdrop-blur md:hidden"
        aria-label="Main mobile"
      >
        <ul className={`grid ${visibleTabs.length === 5 ? 'grid-cols-5' : 'grid-cols-4'}`}>
          {visibleTabs.map((t) => (
            <li key={t.id}>
              <button
                onClick={() => goTab(t.id)}
                aria-current={tab === t.id ? 'page' : undefined}
                className={`relative flex w-full flex-col items-center gap-0.5 py-3 text-[11px] font-semibold ${
                  tab === t.id ? 'text-white' : 'text-slate-400'
                }`}
              >
                <t.Icon className="h-5 w-5" />
                {t.short}
                {t.id === 'chat' && unreadTotal > 0 && (
                  <span className="absolute right-4 top-1.5 rounded-full bg-red-500 px-1.5 py-px text-[10px] font-bold text-white">{unreadTotal}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
