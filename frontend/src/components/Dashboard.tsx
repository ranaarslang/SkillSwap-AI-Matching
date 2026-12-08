import { useEffect, useMemo, useRef, useState } from 'react'
import type { MatchProfile, Profile } from '../api'
import { api, displayName, formatLocation } from '../api'
import { COUNTRIES } from '../countries'
import { Avatar, Chip, IconCalendar, IconPin, IconSearch, IconSpark, IconUsers, RatingStars, ScoreRing, SectionCard, TrustBadge, VerifiedBadge } from './ui'

interface Props {
  matches: MatchProfile[]
  community: MatchProfile[]
  searchQuery: string
  onClearSearch: () => void
  onConnect: (profile: MatchProfile) => void
  onViewProfile: (profile: MatchProfile) => void
  /** Directory (server-side name search) results open the profile modal too. */
  onViewDirectoryProfile: (profile: Profile) => void
  sessionCount: number
  loading: boolean
  error: string
}

function matchesQuery(p: MatchProfile, q: string): boolean {
  const hay = [displayName(p.user), p.user.username, p.bio, p.location, p.country, ...p.teach_skills, ...p.learn_skills]
    .join(' ')
    .toLowerCase()
  return hay.includes(q)
}

function MatchCard({
  profile,
  isMatch,
  onConnect,
  onViewProfile,
}: {
  profile: MatchProfile
  isMatch: boolean
  onConnect: () => void
  onViewProfile: () => void
}) {
  const why: string[] = []
  if (profile.can_teach_you?.length) why.push(`They can teach you: ${profile.can_teach_you.join(', ')}`)
  if (profile.you_can_teach_them?.length) why.push(`You can teach them: ${profile.you_can_teach_them.join(', ')}`)
  return (
    <article className="card-interactive relative flex flex-col gap-3 overflow-hidden p-5">
      {isMatch && <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500" aria-hidden />}
      <div className="flex items-start gap-3">
        <button onClick={onViewProfile} aria-label={`View ${displayName(profile.user)}'s profile`} className="shrink-0 rounded-full transition-transform hover:scale-105">
          <Avatar user={profile.user} color={profile.avatar_color} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={onViewProfile} className="min-w-0 truncate text-[15px] font-bold text-slate-900 hover:text-indigo-700 hover:underline">
              {displayName(profile.user)}
            </button>
            {profile.verified_badge && <VerifiedBadge />}
          </div>
          <p className="truncate text-sm text-slate-500">@{profile.user.username}</p>
          {formatLocation(profile) && (
            <p className="mt-0.5 inline-flex items-center gap-1 text-sm text-slate-500">
              <IconPin className="h-3.5 w-3.5" /> {formatLocation(profile)}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {isMatch ? (
            <ScoreRing score={profile.match_score} />
          ) : (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">below 50%</span>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <TrustBadge score={profile.trust_score} />
        <RatingStars average={profile.average_rating} count={profile.review_count} />
      </div>

      {why.length > 0 && <p className="rounded-xl bg-emerald-50/80 px-3.5 py-2.5 text-sm font-medium leading-relaxed text-emerald-800 ring-1 ring-inset ring-emerald-100">{why.join(' · ')}</p>}
      {profile.same_location && profile.location_bonus > 0 && (
        <p className="rounded-xl bg-indigo-50/80 px-3.5 py-2.5 text-sm font-medium text-indigo-700 ring-1 ring-inset ring-indigo-100">+{profile.location_bonus} same-city bonus</p>
      )}
      {profile.bio && <p className="line-clamp-3 text-sm leading-relaxed text-slate-600">{profile.bio}</p>}

      {profile.teach_skills?.length > 0 && (
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Can teach you</p>
          <div className="flex flex-wrap gap-1.5">{profile.teach_skills.map((s) => <Chip key={s}>{s}</Chip>)}</div>
        </div>
      )}
      {profile.learn_skills?.length > 0 && (
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Wants to learn</p>
          <div className="flex flex-wrap gap-1.5">
            {profile.learn_skills.map((s) => (
              <Chip key={s} tone="emerald">{s}</Chip>
            ))}
          </div>
        </div>
      )}

      <div className="mt-auto flex items-center justify-between pt-1 text-xs text-slate-500">
        <span>{profile.availability ? `Available: ${profile.availability}` : ''}</span>
        {profile.portfolio_link && (
          <a href={profile.portfolio_link} target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 hover:underline">
            Portfolio ↗
          </a>
        )}
      </div>

      <div className="flex gap-2 pt-1">
        <button onClick={onConnect} className="btn-primary flex-1">
          Message
        </button>
        <button onClick={onViewProfile} className="btn-secondary flex-1">
          View profile
        </button>
      </div>
    </article>
  )
}

/** Compact card for a directory-search hit (server-side name search). */
function DirectoryCard({
  profile,
  onConnect,
  onViewProfile,
}: {
  profile: Profile
  onConnect: () => void
  onViewProfile: () => void
}) {
  return (
    <article className="card-interactive flex flex-col gap-3 p-5">
      <div className="flex items-start gap-3">
        <button onClick={onViewProfile} aria-label={`View ${displayName(profile.user)}'s profile`} className="shrink-0 rounded-full transition-transform hover:scale-105">
          <Avatar user={profile.user} color={profile.avatar_color} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={onViewProfile} className="min-w-0 truncate text-[15px] font-bold text-slate-900 hover:text-indigo-700 hover:underline">
              {displayName(profile.user)}
            </button>
            {profile.verified_badge && <VerifiedBadge />}
          </div>
          <p className="truncate text-sm text-slate-500">ID {profile.user.id} · @{profile.user.username}</p>
          {formatLocation(profile) && (
            <p className="mt-0.5 inline-flex items-center gap-1 text-sm text-slate-500">
              <IconPin className="h-3.5 w-3.5" /> {formatLocation(profile)}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <TrustBadge score={profile.trust_score} />
        <RatingStars average={profile.average_rating} count={profile.review_count} />
      </div>
      {profile.teach_skills?.length > 0 && (
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Can teach you</p>
          <div className="flex flex-wrap gap-1.5">{profile.teach_skills.map((s) => <Chip key={s}>{s}</Chip>)}</div>
        </div>
      )}
      {profile.learn_skills?.length > 0 && (
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Wants to learn</p>
          <div className="flex flex-wrap gap-1.5">
            {profile.learn_skills.map((s) => (
              <Chip key={s} tone="emerald">{s}</Chip>
            ))}
          </div>
        </div>
      )}
      <div className="flex gap-2 pt-1">
        <button onClick={onConnect} className="btn-primary flex-1">
          Message
        </button>
        <button onClick={onViewProfile} className="btn-secondary flex-1">
          View profile
        </button>
      </div>
    </article>
  )
}

export default function Dashboard(props: Props) {
  const { matches, community, searchQuery, onClearSearch } = props
  // Location filter (Round 10c): COUNTRY first, city second. The user
  // asked for the full world country list in the location field
  // ("location me sari puri dunia ki country add karni thi") — Round
  // 10b misread that as "the city list was truncated to 4" and shipped
  // a free-text city input only, with no country picker at all. Now the
  // filter has a <select> with the same full 196-entry ISO list the
  // profile/signup pickers use (countries.ts, Pakistan included) —
  // never a list derived from the loaded profiles. City stays free text
  // (no complete per-country city database exists to offer).
  const [countryFilter, setCountryFilter] = useState('')
  const [cityFilter, setCityFilter] = useState('')
  // Live directory search: the navbar search above only filters the
  // matches/community lists loaded at login, so a friend who signed up
  // later (or with no skill overlap) is unfindable there. This queries
  // the server by name/username instead.
  const [dirResults, setDirResults] = useState<Profile[] | null>(null)
  const [dirLoading, setDirLoading] = useState(false)
  const dirSeq = useRef(0)

  const q = searchQuery.trim().toLowerCase()

  useEffect(() => {
    const query = searchQuery.trim()
    if (query.length < 2) {
      setDirResults(null)
      setDirLoading(false)
      return
    }
    setDirLoading(true)
    const seq = ++dirSeq.current
    const timer = window.setTimeout(() => {
      api
        .searchUsers(query)
        .then((r) => {
          if (dirSeq.current === seq) {
            setDirResults(r)
            setDirLoading(false)
          }
        })
        .catch(() => {
          if (dirSeq.current === seq) {
            setDirResults([])
            setDirLoading(false)
          }
        })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchQuery])
  const cityQ = cityFilter.trim().toLowerCase()
  const countryQ = countryFilter.trim().toLowerCase()
  const applyFilters = (list: MatchProfile[]) =>
    list.filter(
      (m) =>
        (!q || matchesQuery(m, q)) &&
        (!countryQ || (m.country || '').toLowerCase() === countryQ) &&
        (!cityQ || (m.location || '').toLowerCase().includes(cityQ)),
    )
  const filteredMatches = useMemo(() => applyFilters(matches), [matches, q, countryFilter, cityFilter])
  const filteredCommunity = useMemo(() => applyFilters(community), [community, q, countryFilter, cityFilter])
  const locationActive = Boolean(countryQ || cityQ)
  const totalResults = filteredMatches.length + filteredCommunity.length

  return (
    <div className="space-y-4">
      {/* Stats row — real numbers from the API only, as white icon tiles
          inside a blue pastel section (school-dashboard design). The
          tiles are flat-icon tiles like the reference: coloured icon,
          big number, small-caps label. */}
      <SectionCard tone="blue" icon={<IconSpark className="h-5 w-5 shrink-0" />} title="Your snapshot" collapsible={false}>
        <div className="grid grid-cols-3 gap-3">
          {[
            { value: matches.length, label: 'AI matches (50%+)', Icon: IconSpark, iconCls: 'text-indigo-600' },
            { value: community.length, label: 'In the community', Icon: IconUsers, iconCls: 'text-emerald-600' },
            { value: props.sessionCount, label: 'Your sessions', Icon: IconCalendar, iconCls: 'text-amber-600' },
          ].map((s) => (
            <div key={s.label} className="ss-tile">
              <s.Icon className={`mx-auto h-8 w-8 ${s.iconCls}`} />
              <div className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">{s.value}</div>
              <div className="mt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">{s.label}</div>
            </div>
          ))}
        </div>
      </SectionCard>

      {props.error && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-inset ring-red-200">
          Couldn&apos;t load matches: {props.error}
        </div>
      )}

      {/* Location filter — full world country list + free-text city
          (Round 10c; see note at countryFilter). */}
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="country-filter" className="text-sm font-semibold text-slate-600">Location</label>
        <select
          id="country-filter"
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          aria-label="Filter by country"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/15"
        >
          <option value="">All countries</option>
          {COUNTRIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <input
          id="city-filter"
          type="text"
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          placeholder="Filter by city…"
          autoComplete="off"
          aria-label="Filter by city"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/15"
        />
        {locationActive && (
          <button
            onClick={() => {
              setCountryFilter('')
              setCityFilter('')
            }}
            className="text-sm font-semibold text-indigo-600 hover:underline"
          >
            Clear location filters
          </button>
        )}
        {q && (
          <span className="rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-800 ring-1 ring-inset ring-indigo-100">
            {totalResults} result{totalResults === 1 ? '' : 's'} for &lsquo;{searchQuery.trim()}&rsquo;
            {' · '}
            <button onClick={onClearSearch} className="font-semibold hover:underline">Clear search</button>
          </span>
        )}
      </div>

      {/* Find people — live directory search by name (not just your matches) */}
      {q.length >= 2 && (
        <SectionCard tone="amber" icon={<IconSearch className="h-5 w-5 shrink-0" />} title="Find people" count={dirResults !== null ? dirResults.length : undefined}>
          <p className="mb-3 text-sm text-slate-500">Everyone on the platform matching &lsquo;{searchQuery.trim()}&rsquo; — even if they are not one of your AI matches.</p>
          {dirLoading ? (
            <p className="text-sm text-slate-500">Searching people…</p>
          ) : dirResults !== null && dirResults.length === 0 ? (
            <p className="rounded-xl bg-white p-4 text-sm text-slate-500 ring-1 ring-slate-200">No people match &lsquo;{searchQuery.trim()}&rsquo;. Try another name, username or skill.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {(dirResults ?? []).map((p) => (
                <DirectoryCard
                  key={p.user.id}
                  profile={p}
                  onConnect={() =>
                    props.onConnect({
                      ...p,
                      match_score: 0,
                      location_bonus: 0,
                      same_location: false,
                      can_teach_you: [],
                      you_can_teach_them: [],
                    })
                  }
                  onViewProfile={() => props.onViewDirectoryProfile(p)}
                />
              ))}
            </div>
          )}
        </SectionCard>
      )}

      {props.loading ? (
        <p className="text-sm text-slate-500">Finding your AI matches…</p>
      ) : totalResults === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-base font-bold text-slate-800">
            {q ? `No results for '${searchQuery.trim()}'` : 'No matches found. Try updating your skill definitions.'}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {q ? 'Try a different name or skill.' : 'Add Superpowers and Growth Desires in your skill account to find matches.'}
          </p>
          {q && (
            <button onClick={onClearSearch} className="btn-primary mt-4">
              Clear search
            </button>
          )}
        </div>
      ) : (
        <>
          {filteredMatches.length > 0 && (
            <SectionCard tone="green" icon={<IconSpark className="h-5 w-5 shrink-0" />} title="Made for you" count={filteredMatches.length}>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredMatches.map((m) => (
                  <MatchCard key={m.user.id} profile={m} isMatch onConnect={() => props.onConnect(m)} onViewProfile={() => props.onViewProfile(m)} />
                ))}
              </div>
            </SectionCard>
          )}
          {filteredCommunity.length > 0 && (
            <SectionCard tone="purple" icon={<IconUsers className="h-5 w-5 shrink-0" />} title="Also in the community" count={filteredCommunity.length}>
              <p className="mb-3 text-sm text-slate-500">Below 50% match — no shared skills yet, but worth a hello.</p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredCommunity.map((m) => (
                  <MatchCard key={m.user.id} profile={m} isMatch={false} onConnect={() => props.onConnect(m)} onViewProfile={() => props.onViewProfile(m)} />
                ))}
              </div>
            </SectionCard>
          )}
        </>
      )}
    </div>
  )
}
