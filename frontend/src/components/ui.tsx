import { useEffect, useState } from 'react'
import type { User } from '../api'
import { displayName, initials } from '../api'


/** Heavy mouse-driven 3D (Round 11b, user order 2026-12-28: sidebar and
 *  features must react to mouse movement). One delegated listener:
 *  cards/tiles/stat-cards/sections/auth-card tilt in perspective toward
 *  the cursor with a gloss highlight that follows it, the navy sidebar
 *  glow tracks the pointer, and a soft page glow follows the mouse.
 *  Fine-pointer + no-reduced-motion only; touch devices keep the CSS
 *  hover/press states. Inline transform is cleared on mouse-leave. */
export function useMouse3D() {
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const TILT: [string, number][] = [
      ['.ss-tile', 14],
      ['.stat-card', 12],
      ['.card-interactive', 11],
      ['.auth-card-3d', 9],
      ['.admin-console .card', 6],
      ['.ss-section', 4],
    ]
    let raf = 0
    let current: HTMLElement | null = null
    const reset = (el: HTMLElement | null) => {
      if (!el) return
      el.style.transform = ''
      el.style.removeProperty('--gx')
      el.style.removeProperty('--gy')
    }
    const onMove = (e: PointerEvent) => {
      const root = document.documentElement
      root.style.setProperty('--mx', `${e.clientX}px`)
      root.style.setProperty('--my', `${e.clientY}px`)
      const target = e.target as HTMLElement
      const sidebar = target.closest?.('.sidebar-3d') as HTMLElement | null
      if (sidebar) {
        const r = sidebar.getBoundingClientRect()
        sidebar.style.setProperty('--sx', `${((e.clientX - r.left) / r.width) * 100}%`)
        sidebar.style.setProperty('--sy', `${((e.clientY - r.top) / r.height) * 100}%`)
      }
      let el: HTMLElement | null = null
      let max = 0
      for (const [sel, deg] of TILT) {
        const hit = target.closest?.(sel) as HTMLElement | null
        if (hit) { el = hit; max = deg; break }
      }
      if (current && current !== el) reset(current)
      current = el
      if (!el) return
      const r = el.getBoundingClientRect()
      const px = (e.clientX - r.left) / r.width
      const py = (e.clientY - r.top) / r.height
      const ry = (px - 0.5) * 2 * max
      const rx = (0.5 - py) * 2 * max
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        if (!el) return
        el.style.transform = `perspective(850px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-6px) scale(1.025)`
        el.style.setProperty('--gx', `${px * 100}%`)
        el.style.setProperty('--gy', `${py * 100}%`)
      })
    }
    const onLeave = () => { reset(current); current = null }
    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      cancelAnimationFrame(raf)
      reset(current)
    }
  }, [])
}


/** KPI count-up (Round 12 dashboard motion): every [data-count]
 *  element counts from 0 to its value when `dep` changes (tab switch /
 *  data load). Non-numeric values are left alone. */
export function useCountUp(dep: unknown) {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-count]'))
    if (!els.length) return
    let raf = 0
    const start = performance.now()
    const DURATION = 950
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION)
      const eased = 1 - Math.pow(1 - t, 3)
      for (const el of els) {
        const target = Number(el.dataset.count)
        if (!Number.isFinite(target)) continue
        el.textContent = Math.round(target * eased).toLocaleString('en-US')
      }
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [dep])
}

// ---- Inline SVG icons (professional, no emoji in the nav) -----------------
function Svg({ d, className = 'h-5 w-5' }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={d} />
    </svg>
  )
}

export const IconUser = ({ className }: { className?: string }) => (
  <Svg className={className} d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
)

export const IconSpark = ({ className }: { className?: string }) => (
  <Svg className={className} d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" />
)

export const IconChat = ({ className }: { className?: string }) => (
  <Svg className={className} d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
)

export const IconStar = ({ className }: { className?: string }) => (
  <Svg className={className} d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
)

export const IconLogout = ({ className }: { className?: string }) => (
  <Svg className={className} d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
)

export const IconClose = ({ className }: { className?: string }) => (
  <Svg className={className} d="M18 6L6 18M6 6l12 12" />
)

export const IconPin = ({ className }: { className?: string }) => (
  <Svg className={className} d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />
)

export const IconCheck = ({ className }: { className?: string }) => (
  <Svg className={className} d="M20 6L9 17l-5-5" />
)

export const IconSwap = ({ className }: { className?: string }) => (
  <Svg className={className} d="M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3" />
)

export const IconShield = ({ className }: { className?: string }) => (
  <Svg className={className} d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4" />
)

export const IconSearch = ({ className }: { className?: string }) => (
  <Svg className={className} d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35" />
)

export const IconGrid = ({ className }: { className?: string }) => (
  <Svg className={className} d="M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z" />
)

export const IconUsers = ({ className }: { className?: string }) => (
  <Svg className={className} d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
)

export const IconCalendar = ({ className }: { className?: string }) => (
  <Svg className={className} d="M3 4h18v18H3zM16 2v4M8 2v4M3 10h18" />
)

export const IconClock = ({ className }: { className?: string }) => (
  <Svg className={className} d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2" />
)

export const IconVideo = ({ className }: { className?: string }) => (
  <Svg className={className} d="M23 7l-7 5 7 5V7zM14 5H3a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z" />
)

export const IconFileText = ({ className }: { className?: string }) => (
  <Svg className={className} d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8" />
)

export const IconCode = ({ className }: { className?: string }) => (
  <Svg className={className} d="M16 18l6-6-6-6M8 6l-6 6 6 6" />
)

export const IconBell = ({ className }: { className?: string }) => (
  <Svg className={className} d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0" />
)

export const IconFlag = ({ className }: { className?: string }) => (
  <Svg className={className} d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7" />
)

export const IconSettings = ({ className }: { className?: string }) => (
  <Svg className={className} d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
)

export const IconChart = ({ className }: { className?: string }) => (
  <Svg className={className} d="M12 20V10M18 20V4M6 20v-4" />
)

export const IconCheckSquare = ({ className }: { className?: string }) => (
  <Svg className={className} d="M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
)

export const IconTrendingUp = ({ className }: { className?: string }) => (
  <Svg className={className} d="M23 6l-9.5 9.5-5-5L1 18M17 6h6v6" />
)

export const IconBook = ({ className }: { className?: string }) => (
  <Svg className={className} d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
)

export const IconMegaphone = ({ className }: { className?: string }) => (
  <Svg className={className} d="M3 11l18-5v12L3 14v-3zM11.6 16.8a3 3 0 1 1-5.8-1.6" />
)

export const IconDownload = ({ className }: { className?: string }) => (
  <Svg className={className} d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
)

export const IconList = ({ className }: { className?: string }) => (
  <Svg className={className} d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
)

export const IconLayers = ({ className }: { className?: string }) => (
  <Svg className={className} d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
)

export const IconKey = ({ className }: { className?: string }) => (
  <Svg className={className} d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
)

// Show/hide password (Round 10c) — eye + pupil need a circle, which the
// single-path Svg helper cannot express, so these render their own svg
// in the same stroke style.
export const IconEye = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className ?? 'h-5 w-5'} aria-hidden>
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

export const IconEyeOff = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className ?? 'h-5 w-5'} aria-hidden>
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
)

// ---- Pastel grouped section (school-dashboard design, user reference
// 2026-12-07) ----------------------------------------------------------
// A soft pastel section card with a deeper pastel header band (icon +
// title + optional count) and a collapsible body. Collapse is local UI
// state only — it hides nothing permanently and changes no feature.
export type SectionTone = 'blue' | 'green' | 'purple' | 'amber' | 'cyan'

const SECTION_TONE_CLS: Record<SectionTone, string> = {
  blue: 'ss-section',
  green: 'ss-section ss-section-green',
  purple: 'ss-section ss-section-purple',
  amber: 'ss-section ss-section-amber',
  cyan: 'ss-section ss-section-cyan',
}

export function SectionCard({
  tone,
  icon,
  title,
  count,
  children,
  collapsible = true,
  id,
}: {
  tone: SectionTone
  icon?: React.ReactNode
  title: string
  count?: number
  children: React.ReactNode
  collapsible?: boolean
  id?: string
}) {
  const [open, setOpen] = useState(true)
  return (
    <section id={id} className={SECTION_TONE_CLS[tone]}>
      <div className="ss-section-head">
        {icon}
        <h2 className="flex-1">{title}</h2>
        {typeof count === 'number' && (
          <span className="rounded-full bg-white/70 px-2 py-0.5 text-xs font-extrabold shadow-sm ring-1 ring-inset ring-black/5">{count}</span>
        )}
        {collapsible && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={open ? `Collapse ${title}` : `Expand ${title}`}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-lg font-bold leading-none transition hover:bg-white/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-current"
          >
            {open ? '−' : '+'}
          </button>
        )}
      </div>
      {open && <div className="ss-section-body">{children}</div>}
    </section>
  )
}

// ---- Brand mark: Option B — two people exchanging a glowing star --------
// Chosen by the user (2026-11-10). AI-generated tile (public/logo.png):
// two abstract figures (violet + sky) passing a golden star between them
// on a deep indigo rounded square. The PNG's corners are transparent
// (rounded-rect alpha mask applied at build time), so no white corners
// show on the dark navbar. Reads on dark and light backgrounds alike.
export function LogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <img
      src="/logo.png"
      alt="Skill Swap Platform logo"
      className={`shrink-0 rounded-[22%] object-cover ${className}`}
      draggable={false}
    />
  )
}

export function Avatar({ user, color, size = 'md' }: { user: User; color?: string; size?: 'sm' | 'md' | 'lg' }) {
  const cls = size === 'lg' ? 'h-16 w-16 text-xl' : size === 'sm' ? 'h-8 w-8 text-xs' : 'h-11 w-11 text-sm'
  return (
    <div
      className={`${cls} shrink-0 rounded-full flex items-center justify-center font-bold text-white ring-2 ring-white shadow-md`}
      style={{ backgroundColor: color || '#4F46E5', boxShadow: '0 4px 12px -2px rgb(15 23 42 / 0.25), inset 0 -10px 18px rgb(0 0 0 / 0.18)' }}
      aria-hidden
    >
      {initials(user)}
    </div>
  )
}

export function Chip({ children, tone = 'indigo' }: { children: React.ReactNode; tone?: 'indigo' | 'emerald' }) {
  const cls = tone === 'emerald' ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/25' : 'bg-indigo-50 text-indigo-700 ring-indigo-600/25'
  return <span className={`inline-block rounded-full ring-1 ring-inset ${cls} text-xs font-semibold px-2.5 py-1 shadow-sm`}>{children}</span>
}

/** Prominent match-score ring (SVG): the score is the hero of a match card. */
export function ScoreRing({ score, size = 68 }: { score: number; size?: number }) {
  const r = 28
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(100, score))
  const offset = c * (1 - pct / 100)
  const gradId = `score-grad-${score >= 75 ? 'hi' : score >= 60 ? 'mid' : 'lo'}`
  const stops =
    score >= 75
      ? [['#7c3aed', '0%'], ['#4f46e5', '100%']]
      : score >= 60
        ? [['#6366f1', '0%'], ['#4f46e5', '100%']]
        : [['#0ea5e9', '0%'], ['#6366f1', '100%']]
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${score}% match`}>
      <svg width={size} height={size} viewBox="0 0 68 68" className="-rotate-90">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            {stops.map(([color, off]) => (
              <stop key={off} offset={off} stopColor={color} />
            ))}
          </linearGradient>
        </defs>
        <circle cx="34" cy="34" r={r} fill="none" stroke="#e2e8f0" strokeWidth="6" />
        <circle
          cx="34"
          cy="34"
          r={r}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-base font-extrabold leading-none tracking-tight text-slate-900">{score}%</span>
        <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-400">match</span>
      </div>
    </div>
  )
}

export function ScoreBadge({ score }: { score: number }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 shadow-sm">
      <span className="h-1.5 w-1.5 rounded-full bg-white/80" /> {score}% match
    </span>
  )
}

export function TrustBadge({ score }: { score: number }) {
  return (
    <span className="inline-flex items-center rounded-full bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200 text-xs font-semibold px-2.5 py-1 shadow-sm" title="Trust score (0–100)">
      <span className="text-amber-500">★</span>&nbsp;{score} trust
    </span>
  )
}

/** Average star rating from received reviews: ★★★★☆ + "4.5 (3)". */
export function RatingStars({ average, count }: { average: number | null; count: number }) {
  if (!count || average === null) {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 text-slate-500 ring-1 ring-inset ring-slate-200 text-xs font-semibold px-2.5 py-1 shadow-sm" title="No ratings yet">
        <span className="text-slate-400">☆</span>&nbsp;No ratings yet
      </span>
    )
  }
  const full = Math.round(average)
  return (
    <span
      className="inline-flex items-center rounded-full bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200 text-xs font-semibold px-2.5 py-1 shadow-sm"
      title={`Rated ${average.toFixed(1)} out of 5 from ${count} review${count === 1 ? '' : 's'}`}
    >
      <span className="tracking-tight text-amber-500">
        {'★'.repeat(full)}
        {'☆'.repeat(5 - full)}
      </span>
      &nbsp;{average.toFixed(1)} ({count})
    </span>
  )
}

export function VerifiedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-bold px-2.5 py-1 shadow-sm" title="Verified account">
      ✓ Verified
    </span>
  )
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    PENDING: 'bg-amber-100 text-amber-800 ring-amber-200',
    ACCEPTED: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
    DECLINED: 'bg-red-100 text-red-800 ring-red-200',
    COMPLETED: 'bg-indigo-100 text-indigo-800 ring-indigo-200',
    CANCELLED: 'bg-slate-200 text-slate-700 ring-slate-300',
  }
  const label = status.charAt(0) + status.slice(1).toLowerCase()
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full ring-1 ring-inset text-xs font-semibold px-2.5 py-1 shadow-sm ${map[status] || 'bg-slate-100 text-slate-700 ring-slate-200'}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  )
}

export function fmtDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function displayUserName(u: User): string {
  return displayName(u)
}
