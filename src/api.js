import { unpackFootprint } from './lib/footprint.js'
import { unpackLonestar } from './lib/lonestar.js'
import { markPercents } from './lib/format.js'
import { unpackPeople } from './lib/people.js'
import { statKey } from './lib/static.js'

// Profile data comes from the thinking-bball API (GET /api/profile/:slug) in dev. A
// static build (VITE_STATIC=1) reads the same documents as files exported by
// thinking-bball's `npm run export:static` into public/ (api/profile/<slug>.json, ...),
// served from the site's base path.
const STATIC = import.meta.env.VITE_STATIC === '1'
export const API_BASE = STATIC ? import.meta.env.BASE_URL.replace(/\/$/, '') : (import.meta.env.VITE_API_BASE || 'http://localhost:8080').replace(/\/$/, '')
// Pages lets browsers cache files for 10 minutes, so after a deploy a browser could pair
// the new app with yesterday's data. Each build's data URLs carry its version (the commit,
// VITE_DATA_VERSION) so a new app always fetches matching data.
const VERSION = import.meta.env.VITE_DATA_VERSION ? `?v=${import.meta.env.VITE_DATA_VERSION}` : ''
const api = (route, file) => (STATIC ? `${API_BASE}/api/${file}${VERSION}` : `${API_BASE}/api/${route}`)

const getJson = async url => {
  const res = await fetch(url)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return markPercents(await res.json())
}

// Playoffs mode reads the same documents built from the playoffs, under playoffs/.
const pre = playoffs => (playoffs ? 'playoffs/' : '')

// Profiles fetched, or on their way, this session: a hover's prefetch serves the click,
// and a profile already here can be shown on the page's first frame (peekProfile).
const profiles = new Map()
const arrived = new Map()
const profileKey = (slug, playoffs) => `${playoffs ? 'po' : 'rs'}|${slug}`
export const fetchProfile = (slug, playoffs = false) => {
  const key = profileKey(slug, playoffs)
  if (!profiles.has(key)) {
    const got = getJson(api(`${pre(playoffs)}profile/${encodeURIComponent(slug)}`, `${pre(playoffs)}profile/${encodeURIComponent(slug)}.json`))
    profiles.set(key, got.then(unpackPeople).then(d => { arrived.set(key, d); return d }, err => { profiles.delete(key); throw err }))
  }
  return profiles.get(key)
}
export const prefetchProfile = (slug, playoffs = false) => { fetchProfile(slug, playoffs).catch(() => {}) }
export const peekProfile = (slug, playoffs = false) => arrived.get(profileKey(slug, playoffs))
// The players index, fetched once a session (the cards and tabs that read it share it).
let players = null
export const fetchPlayers = () => {
  if (!players) players = getJson(api('profiles', 'profiles.json')).catch(err => { players = null; throw err })
  return players
}
// The Leaderboard page's seasons, and one season's players with every stat.
export const fetchLeaderboardSeasons = (playoffs = false) => getJson(api(`${pre(playoffs)}leaderboard`, `${pre(playoffs)}leaderboard/index.json`))
// `delta`: playoffs minus regular season (playoffs only).
export const fetchLeaderboard = (season, playoffs = false, delta = false) => {
  const path = `${pre(playoffs)}leaderboard/${playoffs && delta ? 'delta/' : ''}${season}`
  return getJson(api(path, `${path}.json`))
}
// The last 30 days of the latest regular season, in a season's shape.
export const fetchGlossary = () => getJson(api('glossary', 'glossary.json'))
// Each player's LIFT and BPM one season against the next (the LIFT page's chart).
export const fetchCarryover = () => getJson(api('carryover', 'carryover.json'))
export const fetchLeaderboardRecent = () => getJson(api('leaderboard/recent', 'leaderboard/recent.json'))
// The Team board: its seasons, and every team's season from the team sheet (thinking-bball
// lib/teamboard.js).
export const fetchTeamboardSeasons = () => getJson(api('teamboard', 'teamboard/index.json'))
export const fetchTeamboard = season => getJson(api(`teamboard/${season}`, `teamboard/${season}.json`))
// Each team's most-played and best units of each size in a season (the team card).
export const fetchTeamUnits = season => getJson(api(`teamunits/${season}`, `teamunits/${season}.json`))
// A team-season's units as counts, for the Team board's units view (lib/unitsView.js).
export const fetchUnits = (season, team) => getJson(api(`units/${season}/${team}`, `units/${season}/${team}.json`))
// A team-season's five-man lineups with its players' offensive roles, for the units view by
// role (lib/roleCombos.js).
export const fetchRoles = (season, team) => getJson(api(`roles/${season}/${team}`, `roles/${season}/${team}.json`))
// The Footprint and Lonestar tabs' views (every season and span), fetched when the tab opens.
export const fetchFootprint = slug => getJson(api(`footprint/${encodeURIComponent(slug)}`, `footprint/${encodeURIComponent(slug)}.json`)).then(d => (d && d.fields ? unpackFootprint(d) : d))
// A player's every regular-season shot by season, packed (lib/shot.js unpackDots), for the
// bio card's career view; once per player.
const shotsCache = new Map()
export const fetchShots = slug => {
  if (!shotsCache.has(slug)) shotsCache.set(slug, getJson(api(`shots/${encodeURIComponent(slug)}`, `shots/${encodeURIComponent(slug)}.json`)))
  return shotsCache.get(slug)
}
export const fetchLonestar = slug => getJson(api(`lonestar/${encodeURIComponent(slug)}`, `lonestar/${encodeURIComponent(slug)}.json`)).then(d => (d && d.fields ? unpackLonestar(d) : d))
// Every team with its nickname and depth chart (the team switcher). Fetched once per
// page load; the switcher's triggers start it on hover so the grid is ready on click.
let teamsRequest = null
export const loadTeams = () => {
  teamsRequest = teamsRequest || getJson(api('teams', 'teams.json')).catch(err => {
    teamsRequest = null
    throw err
  })
  return teamsRequest
}
// One stat's league values per season (the season charts' hover histogram); each stat
// is fetched once per page load, when it's first charted.
const distributions = new Map()
export const loadDistribution = (stat, playoffs = false) => {
  const key = pre(playoffs) + stat
  if (!distributions.has(key)) {
    distributions.set(key, getJson(api(`${pre(playoffs)}distribution?stat=${encodeURIComponent(stat)}`, `${pre(playoffs)}distribution/${statKey(stat)}.json`)).catch(err => {
      distributions.delete(key)
      throw err
    }))
  }
  return distributions.get(key)
}
// The league's qualified lineup units' net ratings in a season (the lineup tooltip's
// swarm), fetched once per page load on the first hover.
const lineupLeagueRequests = {}
export const loadLineupLeague = (playoffs = false, season) => {
  const p = pre(playoffs)
  const key = `${p}${season}`
  lineupLeagueRequests[key] = lineupLeagueRequests[key] || getJson(api(`${p}lineups/league?season=${season}`, `${p}lineups-league-${season}.json`)).catch(err => {
    delete lineupLeagueRequests[key]
    throw err
  })
  return lineupLeagueRequests[key]
}
// source (from the API's `headshot`) is 'jersey' (the portrait in his current team's
// jersey), 'portrait' or 'nba' (the styled NBA.com fallback); version changes when the
// image is replaced, so the browser fetches the new one.
// cast: teammates with no profile, by NBA id (the Footprint's anchors, Lonestar's stars).
const HEADSHOT_DIRS = { jersey: 'jersey/base', portrait: 'webp', nba: 'nba', cast: 'cast' }
// A headshot zoomed to the head, as a CSS background layer (the cutouts run from the hair to
// the chest): the Leaderboard chart's marked players, the Glossary's best.
export const headCrop = p => `url("${headshotUrl(p.slug, 400, p.headshotVersion, p.headshot)}") 50% 12% / 140% no-repeat`
export const headshotUrl = (slug, size = 200, version = null, source = 'portrait') => `${API_BASE}/assets/players/${HEADSHOT_DIRS[source] || 'webp'}/${slug}-${size}.webp${version ? `?v=${version}` : ''}`
// A player's other jerseys, as a sprite of bands to lay over his headshot (lib/jersey.js).
export const jerseyUrl = (slug, size, version) => `${API_BASE}/assets/players/jersey/${slug}-${size}.webp?v=${version}`
