import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api'
import type { ChatMessage, Conversation, User } from '../api'
import { IconShield } from './ui'

/**
 * Round 13 — direct chat with the admin.
 *
 * User panel: "Chat with Admin" opens a support thread with the staff
 * account (GET /support/admin/); messages ride the normal chat
 * endpoints, so history, read-tracking and live delivery come free.
 * Admin panel: "Support Inbox" lists every student who has messaged
 * the admin and lets the admin reply in the same thread.
 */

function timeLabel(iso: string) {
  const d = new Date(iso)
  return d.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function SupportThread({
  peer,
  peerTitle,
  peerSub,
  adminStyle = false,
}: {
  peer: User
  peerTitle: string
  peerSub: string
  adminStyle?: boolean
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loaded, setLoaded] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    try {
      const data = await api.getMessages(peer.id)
      setMessages(data)
      setLoaded(true)
    } catch {
      /* keep the last good thread on a transient failure */
    }
  }, [peer.id])

  useEffect(() => {
    load()
    const t = window.setInterval(load, 4000)
    return () => window.clearInterval(t)
  }, [load])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages.length])

  async function send(e: React.FormEvent) {
    e.preventDefault()
    const body = draft.trim()
    if (!body || busy) return
    setBusy(true)
    setError('')
    try {
      const msg = await api.sendMessage({ recipient_id: peer.id, body })
      setMessages((prev) => [...prev, msg])
      setDraft('')
    } catch {
      setError('Message could not be sent. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className={
        adminStyle
          ? 'card flex h-[70vh] flex-col overflow-hidden'
          : 'ss-section flex h-[74vh] flex-col overflow-hidden rounded-panel bg-white shadow-lift ring-1 ring-slate-200/80'
      }
    >
      <div
        className={
          adminStyle
            ? 'flex items-center gap-3 border-b border-[var(--adm-border)] bg-[var(--adm-surface-2)] px-4 py-3'
            : 'flex items-center gap-3 bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-white'
        }
      >
        <span
          className={
            adminStyle
              ? 'flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--adm-btn-from)] to-[var(--adm-btn-to)] text-white shadow'
              : 'flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 ring-1 ring-white/40'
          }
        >
          <IconShield className="h-5 w-5" />
        </span>
        <div>
          <p className={`text-sm font-extrabold ${adminStyle ? 'text-[var(--adm-text)]' : ''}`}>{peerTitle}</p>
          <p className={`text-xs ${adminStyle ? 'text-[var(--adm-text-dim)]' : 'text-indigo-100'}`}>{peerSub}</p>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {loaded && messages.length === 0 && (
          <div className="mx-auto mt-10 max-w-sm text-center">
            <p className={`text-sm font-semibold ${adminStyle ? 'text-[var(--adm-text)]' : 'text-slate-700'}`}>
              {adminStyle ? 'No messages in this thread yet.' : 'Need help? Message the admin directly.'}
            </p>
            <p className={`mt-1 text-sm ${adminStyle ? 'text-[var(--adm-text-dim)]' : 'text-slate-500'}`}>
              {adminStyle
                ? 'Replies you send here go straight to this student.'
                : 'Ask about your account, a session, or anything on the platform — the admin replies here.'}
            </p>
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.is_mine ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 shadow-sm ${
                m.is_mine
                  ? adminStyle
                    ? 'rounded-br-md bg-gradient-to-br from-[var(--adm-btn-from)] to-[var(--adm-btn-to)] text-white'
                    : 'rounded-br-md bg-gradient-to-br from-indigo-600 to-violet-600 text-white'
                  : adminStyle
                    ? 'rounded-bl-md bg-[var(--adm-surface-2)] text-[var(--adm-text)] ring-1 ring-[var(--adm-border)]'
                    : 'rounded-bl-md bg-slate-100 text-slate-800 ring-1 ring-slate-200/70'
              }`}
            >
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{m.body}</p>
              <p className={`mt-1 text-right text-[10px] ${m.is_mine ? 'text-white/70' : adminStyle ? 'text-[var(--adm-text-faint)]' : 'text-slate-400'}`}>
                {timeLabel(m.created_at)}
              </p>
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div role="alert" className="mx-4 mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-inset ring-red-200">
          {error}
        </div>
      )}
      <form onSubmit={send} className={`flex gap-2 px-4 pb-4 pt-1 ${adminStyle ? '' : ''}`}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={adminStyle ? `Reply to ${peerTitle}…` : 'Type your message to the admin…'}
          className={adminStyle ? 'input-dark flex-1' : 'input flex-1'}
          aria-label="Message"
        />
        <button type="submit" disabled={busy || !draft.trim()} className={adminStyle ? 'btn-admin' : 'btn-primary'}>
          {busy ? 'Sending…' : 'Send'}
        </button>
      </form>
    </div>
  )
}

/** User panel: direct thread with the admin account. */
export default function SupportChat() {
  const [admin, setAdmin] = useState<User | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'none' | 'error'>('loading')

  useEffect(() => {
    api
      .getSupportAdmin()
      .then((r) => {
        if (r.admin) {
          setAdmin(r.admin)
          setState('ready')
        } else {
          setState('none')
        }
      })
      .catch(() => setState('error'))
  }, [])

  return (
    <div className="mx-auto w-full max-w-3xl">
      <h2 className="mb-1 text-xl font-extrabold tracking-tight text-slate-900">Chat with Admin</h2>
      <p className="mb-4 text-sm text-slate-500">
        Talk directly to the platform admin — questions, problems, or anything you need help with.
      </p>
      {state === 'loading' && <p className="text-sm text-slate-500">Connecting you to the admin…</p>}
      {state === 'none' && (
        <div className="rounded-panel bg-white p-6 text-sm text-slate-600 shadow-lift ring-1 ring-slate-200/80">
          No admin account is available to message right now. Please try again later.
        </div>
      )}
      {state === 'error' && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-inset ring-red-200">
          Could not reach the admin chat. Please refresh and try again.
        </div>
      )}
      {state === 'ready' && admin && (
        <SupportThread peer={admin} peerTitle="Admin" peerSub="Skill Swap Platform support — replies come here" />
      )}
    </div>
  )
}

/** Admin panel: every student support thread, with reply. */
export function AdminSupportInbox() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selected, setSelected] = useState<User | null>(null)
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(async () => {
    try {
      const data = await api.getConversations()
      // Support threads are with students; staff peers are not support.
      setConversations(data.filter((c) => !c.peer.is_staff))
      setLoaded(true)
    } catch {
      /* keep last good list */
    }
  }, [])

  useEffect(() => {
    load()
    const t = window.setInterval(load, 6000)
    return () => window.clearInterval(t)
  }, [load])

  return (
    <section className="space-y-4">
      <p className="text-sm text-[var(--adm-text-dim)]">
        Students who message the admin from their panel appear here. Open a thread to reply — your reply goes
        straight to their “Chat with Admin”.
      </p>
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="card max-h-[70vh] overflow-y-auto p-2">
          {loaded && conversations.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-[var(--adm-text-dim)]">
              No student has messaged the admin yet.
            </p>
          )}
          {conversations.map((c) => (
            <button
              key={c.peer.id}
              type="button"
              onClick={() => setSelected(c.peer)}
              className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                selected?.id === c.peer.id
                  ? 'bg-[var(--adm-accent-soft)] ring-1 ring-[var(--adm-accent-ring)]'
                  : 'hover:bg-[var(--adm-surface-2)]'
              }`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-sm font-bold text-white">
                {(c.peer.full_name || c.peer.username || '?').slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-sm font-bold text-[var(--adm-text)]">
                    {c.peer.full_name || c.peer.username}
                  </span>
                  {c.unread_count > 0 && (
                    <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {c.unread_count}
                    </span>
                  )}
                </span>
                <span className="block truncate text-xs text-[var(--adm-text-dim)]">
                  {c.last_message?.body ?? ''}
                </span>
              </span>
            </button>
          ))}
        </div>
        {selected ? (
          <SupportThread
            key={selected.id}
            peer={selected}
            peerTitle={selected.full_name || selected.username}
            peerSub={`@${selected.username} — student support thread`}
            adminStyle
          />
        ) : (
          <div className="card flex h-[70vh] items-center justify-center p-6 text-center text-sm text-[var(--adm-text-dim)]">
            Pick a student on the left to open their thread and reply.
          </div>
        )}
      </div>
    </section>
  )
}
