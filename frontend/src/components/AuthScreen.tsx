import { useState } from 'react'
import { api, ApiError, ACCESS_KEY, REFRESH_KEY, USER_KEY } from '../api'
import type { User } from '../api'
import type { AdminTheme } from './AdminPanel'
import { COUNTRIES } from '../countries'
import SkillPicker from './SkillPicker'
import { IconCheck, IconEye, IconEyeOff, IconShield, LogoMark, useMouse3D } from './ui'

const FEATURES = [
  { title: 'AI-powered matching', text: 'Our AI pairs your teaching skills with people who want to learn them — and vice versa.' },
  { title: 'Real conversations', text: 'Message your matches, schedule a swap session, and learn together live.' },
  { title: 'Trusted community', text: 'Every completed session builds a trust score, so you always know who you are learning from.' },
]

export default function AuthScreen({ onAuthed, variant, adminTheme = 'crm' }: { onAuthed: (user: User, opts?: { adminLogin?: boolean }) => void; variant?: 'admin'; adminTheme?: AdminTheme }) {
  useMouse3D()
  const isAdmin = variant === 'admin'
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [step, setStep] = useState<1 | 2>(1)
  // Round 8: forgot-password views. The reset link lands here as
  // #/reset-password/<uidb64>/<token> — read from the hash on mount,
  // so no App.tsx routing change is needed.
  const [resetParams, setResetParams] = useState<{ uidb64: string; token: string } | null>(() => {
    const m = window.location.hash.match(/^#\/reset-password\/([^/]+)\/([^/]+)$/)
    return m ? { uidb64: m[1], token: m[2] } : null
  })
  const [view, setView] = useState<'auth' | 'forgot' | 'reset'>(() => {
    return window.location.hash.startsWith('#/reset-password/') ? 'reset' : 'auth'
  })
  const [forgotIdentifier, setForgotIdentifier] = useState('')
  const [forgotMode, setForgotMode] = useState<'email' | 'queue' | 'manual' | ''>('')
  const [forgotDetail, setForgotDetail] = useState('')
  const [emailConfigured, setEmailConfigured] = useState<boolean | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [resetDone, setResetDone] = useState(false)
  const [emailOrUsername, setEmailOrUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  // Round 10c: show/hide password on the login form (student + admin
  // share this one form, so one toggle covers both).
  const [showPassword, setShowPassword] = useState(false)
  const [fullName, setFullName] = useState('')
  const [country, setCountry] = useState('')
  const [city, setCity] = useState('')
  const [teachSkills, setTeachSkills] = useState<string[]>([])
  const [learnSkills, setLearnSkills] = useState<string[]>([])
  const [teachError, setTeachError] = useState('')
  const [learnError, setLearnError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function switchMode(next: 'login' | 'signup') {
    setMode(next)
    setStep(1)
    setError('')
    setTeachError('')
    setLearnError('')
  }

  function continueToSkills(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!fullName.trim() || !email.trim() || password.length < 6) return
    setStep(2)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setTeachError('')
    setLearnError('')
    if (mode === 'signup') {
      let ok = true
      if (teachSkills.length === 0) {
        setTeachError('Pick at least one skill you can teach — your matches are built from this.')
        ok = false
      }
      if (learnSkills.length === 0) {
        setLearnError('Pick at least one skill you want to learn — your matches are built from this.')
        ok = false
      }
      if (!ok) return
    }
    setBusy(true)
    try {
      const res =
        mode === 'login'
          ? await api.login({ email_or_username: emailOrUsername, password })
          : await api.signup({ email, password, full_name: fullName, teach_skills: teachSkills, learn_skills: learnSkills, country: country || undefined, location: city || undefined })
      // Dedicated admin login: staff only. A student signing in here is
      // turned away with a clear message — they use the student login.
      if (isAdmin && !res.user.is_staff) {
        localStorage.removeItem(ACCESS_KEY)
        localStorage.removeItem(REFRESH_KEY)
        localStorage.removeItem(USER_KEY)
        setError('This login is for staff only. Please use the student login to sign in as a student.')
        return
      }
      localStorage.setItem(ACCESS_KEY, res.access)
      localStorage.setItem(REFRESH_KEY, res.refresh)
      localStorage.setItem(USER_KEY, JSON.stringify(res.user))
      onAuthed(res.user, { adminLogin: isAdmin })
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  // Round 8: forgot password. The server answers with a `mode` that
  // says which path applies — the UI never guesses and never claims
  // an email was sent when it was not.
  async function openForgot() {
    setError('')
    setForgotMode('')
    setForgotDetail('')
    setView('forgot')
    try {
      const s = await api.getPasswordResetStatus()
      setEmailConfigured(s.email_configured)
    } catch {
      setEmailConfigured(null)
    }
  }

  async function submitForgot(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!forgotIdentifier.trim()) return
    setBusy(true)
    try {
      const res = await api.requestPasswordReset(forgotIdentifier.trim())
      setForgotMode(res.mode)
      setForgotDetail(res.detail)
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function submitReset(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('The two passwords do not match.')
      return
    }
    if (!resetParams) {
      setError('This reset link is incomplete. Ask for a new one from the login screen.')
      return
    }
    setBusy(true)
    try {
      const res = await api.confirmPasswordReset({
        uidb64: resetParams.uidb64,
        token: resetParams.token,
        new_password: newPassword,
      })
      setForgotDetail(res.detail)
      setResetDone(true)
      window.location.hash = ''
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  function backToLogin() {
    setView('auth')
    setMode('login')
    setError('')
    setForgotMode('')
    setForgotDetail('')
    setResetDone(false)
    window.location.hash = isAdmin ? '#/admin-login' : ''
  }

  const inputCls = isAdmin ? 'input-dark' : 'input'
  const labelCls = isAdmin
    ? 'mb-1 block text-sm font-medium text-[var(--adm-text)]'
    : 'mb-1 block text-sm font-medium text-slate-700'
  const alertCls = isAdmin
    ? 'rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-inset ring-red-200'
    : 'rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-inset ring-red-200'

  const panelMode = isAdmin ? 'admin' : view === 'auth' ? mode : 'login'
  return (
    <div
      className="liquid-stage flex min-h-screen items-center justify-center px-4 py-8 sm:px-6"
      data-admin-theme={isAdmin ? adminTheme : undefined}
    >
      <div className="liquid-blob h-96 w-96 bg-indigo-500" style={{ top: '-8rem', left: '-6rem' }} aria-hidden />
      <div className="liquid-blob h-80 w-80 bg-sky-400" style={{ bottom: '-7rem', right: '-4rem', animationDelay: '-6s' }} aria-hidden />
      <div className="relative w-full max-w-5xl">
        {/* Liquid login card (Round 12): blue panel with an S-curve edge
            sweeps to the other side on Sign up / Sign in, glossy orbs
            ride in its corner, form fields stagger in — after the
            Code & Chill liquid login reel the user picked. */}
        <div className="liquid-card" data-mode={panelMode}>
          <aside className={`liquid-panel ${isAdmin ? 'liquid-panel-admin' : ''} min-h-[240px] lg:min-h-[640px]`}>
            <div className="orb" style={{ width: 118, height: 118, left: 26, bottom: 30 }} aria-hidden />
            <div className="orb" style={{ width: 64, height: 64, left: 128, bottom: 18, animationDelay: '-2s' }} aria-hidden />
            <div className="orb" style={{ width: 40, height: 40, left: 96, bottom: 118, animationDelay: '-4s' }} aria-hidden />
            <div className="orb" style={{ width: 26, height: 26, right: 34, top: 42, animationDelay: '-1s' }} aria-hidden />
            <div className="orb" style={{ width: 16, height: 16, right: 84, top: 96, animationDelay: '-3s' }} aria-hidden />
            <div className={`liquid-panel-copy absolute inset-0 flex flex-col p-8 lg:p-12 ${panelMode === 'signup' ? 'liquid-copy-off' : ''}`}>
              <div className="flex items-center gap-3">
                <LogoMark className="h-11 w-11" />
                <span className="text-lg font-extrabold leading-tight tracking-tight">
                  Skill Swap <span className="text-indigo-200">Platform</span>
                  <span className="block text-sm font-semibold text-indigo-200">with AI Matching</span>
                </span>
              </div>
              <div className="mt-10 lg:mt-16">
                <h1 className="text-4xl font-extrabold uppercase leading-[1.05] tracking-tight lg:text-5xl">
                  {isAdmin ? 'Admin Console' : 'Welcome Back'}
                </h1>
                <p className="mt-3 max-w-sm text-base leading-relaxed text-indigo-100">
                  {isAdmin
                    ? 'Staff only — sign in to manage the platform, its users and its sessions.'
                    : 'Teach what you know. Learn what you don’t. Pick up right where you left off.'}
                </p>
              </div>
              <ul className="mt-auto hidden space-y-2.5 pb-24 lg:block">
                {FEATURES.map((f) => (
                  <li key={f.title} className="flex items-center gap-2.5 text-sm font-semibold text-white/95">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 ring-1 ring-white/35">
                      <IconCheck className="h-3.5 w-3.5" />
                    </span>
                    {f.title}
                  </li>
                ))}
              </ul>
            </div>
            {!isAdmin && (
              <div className={`liquid-panel-copy absolute inset-0 flex flex-col p-8 lg:p-12 ${panelMode === 'signup' ? '' : 'liquid-copy-off'}`}>
                <div className="flex items-center gap-3">
                  <LogoMark className="h-11 w-11" />
                  <span className="text-lg font-extrabold leading-tight tracking-tight">
                    Skill Swap <span className="text-indigo-200">Platform</span>
                    <span className="block text-sm font-semibold text-indigo-200">with AI Matching</span>
                  </span>
                </div>
                <div className="mt-10 lg:mt-16">
                  <h1 className="text-4xl font-extrabold uppercase leading-[1.05] tracking-tight lg:text-5xl">Hello, Friend</h1>
                  <p className="mt-3 max-w-sm text-base leading-relaxed text-indigo-100">
                    Start your first skill swap. Free for students — no card required.
                  </p>
                </div>
                <ul className="mt-auto hidden space-y-2.5 pb-24 lg:block">
                  {FEATURES.map((f) => (
                    <li key={f.title} className="flex items-center gap-2.5 text-sm font-semibold text-white/95">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 ring-1 ring-white/35">
                        <IconCheck className="h-3.5 w-3.5" />
                      </span>
                      {f.title}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>

          <div className="liquid-form">
            <div className="mx-auto w-full max-w-md px-6 py-8 sm:px-8 lg:py-12">
            {isAdmin ? (
              <div>
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--adm-btn-from)] to-[var(--adm-btn-to)] text-white shadow-lg">
                    <IconShield className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--adm-accent)]">Admin Console</p>
                    <h2 className="text-xl font-extrabold tracking-tight text-[var(--adm-text)]">Admin Login</h2>
                    <p className="text-sm text-[var(--adm-text-dim)]">Staff only — sign in to manage the platform.</p>
                  </div>
                </div>
              </div>
            ) : view === 'auth' ? (
              <div key={`head-${mode}`} className="form-stagger">
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                  {mode === 'login' ? 'Sign in' : 'Create account'}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {mode === 'login'
                    ? 'Welcome back to Skill Swap Platform with AI Matching.'
                    : 'Tell us what you can teach and what you want to learn.'}
                </p>
              </div>
            ) : null}

            {view === 'auth' && mode === 'signup' && (
              <ol className="mt-5 flex items-center gap-2 text-xs font-semibold" aria-label="Sign-up progress">
                <li className={`flex items-center gap-1.5 ${step >= 1 ? 'text-indigo-700' : 'text-slate-400'}`}>
                  <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${step >= 1 ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-500'}`}>1</span>
                  Your account
                </li>
                <li className="h-px flex-1 bg-slate-200" aria-hidden />
                <li className={`flex items-center gap-1.5 ${step === 2 ? 'text-indigo-700' : 'text-slate-400'}`}>
                  <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${step === 2 ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-500'}`}>2</span>
                  Your skills
                </li>
              </ol>
            )}

            {view === 'auth' && (
              <>
            {mode === 'login' ? (
              <form onSubmit={submit} className="form-stagger mt-6 space-y-4">
                <div>
                  <label className={labelCls} htmlFor="email_or_username">Email or username</label>
                  <input id="email_or_username" className={inputCls} value={emailOrUsername} onChange={(e) => setEmailOrUsername(e.target.value)} required autoComplete="username" placeholder="you@university.edu" />
                </div>
                <div>
                  <label className={labelCls} htmlFor="password">Password</label>
                  <div className="relative">
                    <input id="password" type={showPassword ? 'text' : 'password'} className={`${inputCls} pr-11`} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" placeholder="••••••••" />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className={`absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-[0.65rem] ${isAdmin ? 'text-[var(--adm-text-dim)] hover:text-[var(--adm-text)]' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                      {showPassword ? <IconEyeOff className="h-5 w-5" /> : <IconEye className="h-5 w-5" />}
                    </button>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={openForgot}
                    className={`text-sm font-semibold ${isAdmin ? 'text-[var(--adm-accent)] hover:text-[var(--adm-accent-text)]' : 'text-indigo-600 hover:text-indigo-700'}`}
                  >
                    Forgot password?
                  </button>
                </div>
                {error && (
                  <div role="alert" className={alertCls}>{error}</div>
                )}
                <button type="submit" disabled={busy} className={isAdmin ? 'btn-admin w-full' : 'btn-primary w-full'}>
                  {busy ? 'Please wait…' : 'Log in'}
                </button>
              </form>
            ) : step === 1 ? (
              <form onSubmit={continueToSkills} className="form-stagger mt-6 space-y-4">
                <div>
                  <label className={labelCls} htmlFor="full_name">Full name</label>
                  <input id="full_name" className={inputCls} value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="name" placeholder="e.g. Maya Chen" />
                </div>
                <div>
                  <label className={labelCls} htmlFor="su-email">Email</label>
                  <input id="su-email" type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="you@university.edu" />
                </div>
                <div>
                  <label className={labelCls} htmlFor="su-password">Password</label>
                  <input id="su-password" type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} autoComplete="new-password" placeholder="At least 6 characters" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls} htmlFor="su-country">Country</label>
                    <select id="su-country" className={inputCls} value={country} onChange={(e) => setCountry(e.target.value)} autoComplete="country-name">
                      <option value="">Select country…</option>
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="su-city">City / area</label>
                    <input id="su-city" className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" placeholder="e.g. New York" />
                  </div>
                </div>
                <p className="-mt-2 text-xs text-slate-400">Country and city are optional — you can add them later on your profile. They help students near you find you.</p>
                <button type="submit" className={isAdmin ? 'btn-admin w-full' : 'btn-primary w-full'}>
                  Continue to your skills →
                </button>
                <p className="text-center text-xs text-slate-400">Step 2 asks what you can teach and what you want to learn — both are required so other students can find you.</p>
              </form>
            ) : (
              <form onSubmit={submit} className="form-stagger mt-6 space-y-6">
                <SkillPicker
                  id="su-teach"
                  label="What can you teach?"
                  hint="These are your Superpowers — other students will see them on your profile and can ask you to teach them."
                  selected={teachSkills}
                  onChange={(v) => {
                    setTeachSkills(v)
                    setTeachError('')
                  }}
                  tone="indigo"
                  error={teachError}
                />
                <SkillPicker
                  id="su-learn"
                  label="What do you want to learn?"
                  hint="These are your Growth Desires — students who teach these will see you as a match."
                  selected={learnSkills}
                  onChange={(v) => {
                    setLearnSkills(v)
                    setLearnError('')
                  }}
                  tone="emerald"
                  error={learnError}
                />
                {error && (
                  <div role="alert" className={alertCls}>{error}</div>
                )}
                <div className="flex gap-3">
                  <button type="button" onClick={() => setStep(1)} className="btn-secondary">
                    ← Back
                  </button>
                  <button type="submit" disabled={busy} className="btn-primary flex-1">
                    {busy ? 'Creating your account…' : 'Create account'}
                  </button>
                </div>
              </form>
            )}
              </>
            )}

            {!isAdmin && view === 'auth' && (
              <p className="mt-6 text-center text-sm text-slate-500">
                {mode === 'login' ? (
                  <>Don&apos;t have an account?{' '}
                    <button type="button" onClick={() => switchMode('signup')} className="font-bold text-indigo-600 hover:text-indigo-700">Sign up</button>
                  </>
                ) : (
                  <>Already have an account?{' '}
                    <button type="button" onClick={() => switchMode('login')} className="font-bold text-indigo-600 hover:text-indigo-700">Sign in</button>
                  </>
                )}
              </p>
            )}

            {/* Round 8: forgot password — same card, both login screens. */}
            {view === 'forgot' && (
              <div className="mt-6 space-y-4">
                <div>
                  <h2 className={`text-xl font-extrabold tracking-tight ${isAdmin ? 'text-[var(--adm-text)]' : 'text-slate-900'}`}>Forgot password?</h2>
                  <p className={`mt-1 text-sm ${isAdmin ? 'text-[var(--adm-text-dim)]' : 'text-slate-500'}`}>
                    {emailConfigured === false
                      ? 'Email reset is not set up on this platform yet — your request goes to the admin, who will send you a temporary password.'
                      : 'Enter the email or username of your account and we will send you a way back in.'}
                  </p>
                </div>
                {forgotMode === '' ? (
                  <form onSubmit={submitForgot} className="space-y-4">
                    <div>
                      <label className={labelCls} htmlFor="forgot-identifier">Email or username</label>
                      <input id="forgot-identifier" className={inputCls} value={forgotIdentifier} onChange={(e) => setForgotIdentifier(e.target.value)} required autoComplete="username" placeholder="you@university.edu" />
                    </div>
                    {error && (
                      <div role="alert" className={alertCls}>{error}</div>
                    )}
                    <button type="submit" disabled={busy} className={isAdmin ? 'btn-admin w-full' : 'btn-primary w-full'}>
                      {busy ? 'Please wait…' : 'Send reset instructions'}
                    </button>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div role="status" className={`rounded-lg px-3 py-2.5 text-sm ring-1 ring-inset ${isAdmin ? 'bg-[var(--adm-accent-soft)] text-[var(--adm-accent-text)] ring-[var(--adm-accent-ring)]' : 'bg-indigo-50 text-indigo-800 ring-indigo-200'}`}>
                      {forgotDetail}
                    </div>
                    {forgotMode === 'manual' && (
                      <div className={`rounded-xl border px-3.5 py-3 text-sm shadow-sm ${isAdmin ? 'border-[var(--adm-border)] bg-[var(--adm-surface-2)] text-[var(--adm-text-dim)]' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
                        <p className="font-semibold text-inherit">How the owner resets a staff password</p>
                        <p className="mt-1">Only the site owner can reset a staff password — there is no other admin to approve it. On the server, run:</p>
                        <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 px-3 py-2 text-xs leading-relaxed text-slate-100">cd backend{'\n'}python manage.py changepassword admin</pre>
                        <p className="mt-2">Then type a new password when asked. To enable emailed reset links instead, set up SMTP on the backend (a Gmail app password in the Render env vars) and make sure the admin account has a real email address.</p>
                      </div>
                    )}
                    {forgotMode === 'queue' && (
                      <p className={`text-sm ${isAdmin ? 'text-[var(--adm-text-dim)]' : 'text-slate-500'}`}>Once the admin sends your temporary password, log in with it and change it from your profile — a temporary password is only for getting back in.</p>
                    )}
                  </div>
                )}
                <button type="button" onClick={backToLogin} className={`text-sm font-semibold ${isAdmin ? 'text-[var(--adm-accent)] hover:text-[var(--adm-accent-text)]' : 'text-indigo-600 hover:text-indigo-700'}`}>
                  ← Back to login
                </button>
              </div>
            )}

            {/* Round 8: completing an emailed reset link. */}
            {view === 'reset' && (
              <div className="mt-6 space-y-4">
                <div>
                  <h2 className={`text-xl font-extrabold tracking-tight ${isAdmin ? 'text-[var(--adm-text)]' : 'text-slate-900'}`}>Choose a new password</h2>
                  <p className={`mt-1 text-sm ${isAdmin ? 'text-[var(--adm-text-dim)]' : 'text-slate-500'}`}>This link works once — after you set a new password it stops working.</p>
                </div>
                {resetDone ? (
                  <div className="space-y-4">
                    <div role="status" className={`rounded-lg px-3 py-2.5 text-sm ring-1 ring-inset ${isAdmin ? 'bg-[var(--adm-accent-soft)] text-[var(--adm-accent-text)] ring-[var(--adm-accent-ring)]' : 'bg-indigo-50 text-indigo-800 ring-indigo-200'}`}>
                      {forgotDetail || 'Password changed. You can now log in with your new password.'}
                    </div>
                    <button type="button" onClick={backToLogin} className={isAdmin ? 'btn-admin w-full' : 'btn-primary w-full'}>
                      Back to login
                    </button>
                  </div>
                ) : (
                  <form onSubmit={submitReset} className="space-y-4">
                    <div>
                      <label className={labelCls} htmlFor="reset-new-password">New password</label>
                      <input id="reset-new-password" type="password" className={inputCls} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={6} autoComplete="new-password" placeholder="At least 6 characters" />
                    </div>
                    <div>
                      <label className={labelCls} htmlFor="reset-confirm-password">Confirm new password</label>
                      <input id="reset-confirm-password" type="password" className={inputCls} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={6} autoComplete="new-password" placeholder="Repeat the new password" />
                    </div>
                    {error && (
                      <div role="alert" className={alertCls}>{error}</div>
                    )}
                    <button type="submit" disabled={busy} className={isAdmin ? 'btn-admin w-full' : 'btn-primary w-full'}>
                      {busy ? 'Please wait…' : 'Set new password'}
                    </button>
                    <button type="button" onClick={backToLogin} className={`w-full text-center text-sm font-semibold ${isAdmin ? 'text-[var(--adm-accent)] hover:text-[var(--adm-accent-text)]' : 'text-indigo-600 hover:text-indigo-700'}`}>
                      ← Back to login
                    </button>
                  </form>
                )}
              </div>
            )}

            {isAdmin ? (
              <p className="mt-5 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-surface-2)] px-3.5 py-2.5 text-sm text-[var(--adm-text-dim)] shadow-sm">
                Staff accounts never appear in student matching. If you are a student, use the normal login instead.
              </p>
            ) : (
              <div className="mt-5 rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-violet-50 px-3.5 py-2.5 text-sm text-indigo-800 shadow-sm">
                <span className="font-semibold">Try the demo:</span> maya / demo1234 (also leo / demo1234)
              </div>
            )}
            </div>
          </div>
        </div>
        {isAdmin ? (
          <p className="mt-5 text-center text-sm">
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault()
                window.location.hash = ''
              }}
              className="font-semibold text-indigo-200 hover:text-white"
            >
              ← Back to student login
            </a>
          </p>
        ) : (
          <p className="mt-5 text-center text-sm text-indigo-200">
            Staff member?{' '}
            <a
              href="#/admin-login"
              onClick={(e) => {
                e.preventDefault()
                window.location.hash = '#/admin-login'
              }}
              className="font-bold text-white hover:text-indigo-100"
            >
              Admin Login →
            </a>
          </p>
        )}
        <p className="mt-3 text-center text-xs text-indigo-300/80">Skill Swap Platform with AI Matching — a student skill-exchange platform.</p>
      </div>
    </div>
  )
}
