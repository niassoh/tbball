import { hasRole, ROLES } from './role.js'

// The units view by role (components/RoleCombos.jsx): lineups with the same mix of
// offensive roles summed as one unit, from thinking-bball's roles files (lib/profile.js
// rolesDoc), which hold every five a team used, packed. A player's role is his main one (the
// Leaderboard's, tags and a creator's kind dropped), so a combo is a list of roles, one
// for each player, in ROLES' order: two spot-ups are the role twice.

const SHORT = {
  'Primary Creator': 'Primary',
  'Secondary Creator': 'Secondary',
  'Movement Shooter': 'Movement',
  'Spot-Up Shooter': 'Spot-Up',
  'Stretch / Pick-and-Pop': 'Stretch',
  'Mid-Range & Post': 'Post',
  'Rim Finisher': 'Rim'
}
export const roleName = role => SHORT[role] || role
const mainOf = role => (role ? ROLES.find(r => hasRole(role.split(' + ')[0], r)) || null : null)

// A combo's roles, each once with how many players fill it.
export const slotsOf = roles => [...new Set(roles)].map(role => ({ role, n: roles.filter(r => r === role).length }))
// The roles in the makeup grid's columns, by what they give a lineup.
export const FAMILIES = [
  ['Create', ['Primary Creator', 'Secondary Creator', 'Connector']],
  ['Shoot', ['Movement Shooter', 'Spot-Up Shooter', 'Stretch / Pick-and-Pop']],
  ['Inside', ['Mid-Range & Post', 'Rim Finisher']]
]
export const comboName = roles => slotsOf(roles).map(({ role, n }) => (n > 1 ? `${n} ${roleName(role)}` : roleName(role))).join(' · ')

const add = (a, b) => a.map((v, i) => v + (b[i] || 0))
const sum = lineups => lineups.reduce((a, l) => ({
  seconds: a.seconds + l.seconds, offPoss: a.offPoss + l.offPoss, defPoss: a.defPoss + l.defPoss,
  scored: a.scored + l.t[0], allowed: a.allowed + l.o[0]
}), { seconds: 0, offPoss: 0, defPoss: 0, scored: 0, allowed: 0 })

// Lineups together: minutes and net per 100 (null without the ball on both ends).
export const rate = lineups => {
  const s = sum(lineups)
  const ok = s.offPoss > 0 && s.defPoss > 0
  return { minutes: s.seconds / 60, net: ok ? (100 * s.scored) / s.offPoss - (100 * s.allowed) / s.defPoss : null }
}

// Every way to pick k of a list.
const picks = (list, k, start = 0) => (k === 0 ? [[]] : list.slice(start).flatMap((x, i) => picks(list, k - 1, start + i + 1).map(rest => [x, ...rest])))
const orderOf = role => ROLES.indexOf(role)
const keyOf = roles => roles.join('|')

// A team's units view (lib/unitsView.js combine) with its units by role: each combo of 2
// to 5 roles, its counts the sum of the lineups holding it (a lineup counts once however
// many ways it does), in the shape of the units it replaces so the board reads both. A
// player without a role is in no combo; `covered` is the share of minutes whose five all
// have one. `doc`'s fives, with their combo, stay on the view for the card. A five carries
// its own points; its other counts come summed over every five with its roles (`mixes`).
export const roleView = (view, doc) => {
  const roleOf = new Map(doc.players.map(p => [p.id, mainOf(p.role)]))
  const units = { 2: new Map(), 3: new Map(), 4: new Map(), 5: new Map() }
  const lgOff = view.total.lgOff / view.total.offPoss
  const lgDef = view.total.lgDef / view.total.defPoss
  const width = doc.fields.length
  const mixes = doc.mixes.map(m => ({ roles: null, seconds: 0, offPoss: 0, defPoss: 0, t: m.slice(0, width), o: m.slice(width) }))
  const fives = doc.lineups.map(row => {
    const ids = row.slice(0, 5).map(i => doc.players[i].id)
    const [seconds, offPoss, defPoss, scored, allowed, at] = row.slice(5)
    const mix = mixes[at]
    mix.roles ||= ids.map(id => roleOf.get(id)).filter(Boolean).sort((a, b) => orderOf(a) - orderOf(b))
    Object.assign(mix, { seconds: mix.seconds + seconds, offPoss: mix.offPoss + offPoss, defPoss: mix.defPoss + defPoss })
    return { ids, seconds, offPoss, defPoss, t: [scored], o: [allowed], combo: mix.roles.length === 5 ? keyOf(mix.roles) : null }
  })
  for (const { roles, ...l } of mixes) {
    for (const k of [2, 3, 4, 5]) {
      for (const key of new Set(picks(roles, k).map(keyOf))) {
        const u = units[k].get(key)
        if (!u) units[k].set(key, { key, ids: key.split('|'), seconds: l.seconds, offPoss: l.offPoss, defPoss: l.defPoss, t: [...l.t], o: [...l.o], rank: null, seasons: [doc.season] })
        else Object.assign(u, { seconds: u.seconds + l.seconds, offPoss: u.offPoss + l.offPoss, defPoss: u.defPoss + l.defPoss, t: add(u.t, l.t), o: add(u.o, l.o) })
      }
    }
  }
  return {
    ...view,
    fields: doc.fields,
    byRole: true,
    units: Object.fromEntries(Object.entries(units).map(([k, m]) => [k, [...m.values()].map(u => ({ ...u, lgOff: lgOff * u.offPoss, lgDef: lgDef * u.defPoss }))])),
    fives,
    people: new Map(doc.players.map(p => [p.id, { ...p, main: roleOf.get(p.id) }])),
    covered: rate(fives.filter(l => l.combo)).minutes / rate(fives).minutes
  }
}

// The same combo on every team: how many used it, its minutes and net together.
export const comboLeague = (views, k, key) => {
  const same = views.map(v => (v.units[k] || []).find(u => u.key === key)).filter(Boolean)
  return { teams: same.length, ...rate(same) }
}

// Who filled a five-man combo: a lane for each role (`n` spots), its players by minutes,
// each with the combo's net with him. With `who`, only the lineups he's in.
export const lanesOf = (view, key, who = null) => {
  const all = view.fives.filter(l => l.combo === key)
  const mine = who ? all.filter(l => l.ids.includes(who)) : all
  const ids = [...new Set(mine.flatMap(l => l.ids))]
  return slotsOf(key.split('|')).map(({ role, n }) => ({
    role, n,
    players: ids.filter(id => view.people.get(id).main === role)
      .map(id => ({ ...view.people.get(id), with: rate(mine.filter(l => l.ids.includes(id))) }))
      .sort((a, b) => b.with.minutes - a.with.minutes)
  }))
}

// A lane's spots, a row for each of the `n` who play the role at once, every row the combo's
// minutes long: most minutes first, a player goes in the row with the most room, and what
// doesn't fit carries over to another (`rest`), so the rows come out full.
export const spotsOf = ({ n, players }) => {
  const length = players.reduce((a, p) => a + p.with.minutes, 0) / n
  const rows = Array.from({ length: n }, () => ({ room: length, parts: [] }))
  for (const p of players) {
    let left = p.with.minutes
    while (left > 1e-6) {
      const row = rows.reduce((a, r) => (r.room > a.room ? r : a))
      const minutes = Math.min(left, row.room)
      if (minutes <= 1e-6) break
      row.parts.push({ p, minutes, rest: left < p.with.minutes })
      row.room -= minutes
      left -= minutes
    }
  }
  return rows.map(r => r.parts)
}

// The five's LIFT together, averaged over a combo's minutes, counting only lineups whose
// players all have one (null with none).
export const liftOf = (view, key) => {
  const all = view.fives.filter(l => l.combo === key).map(l => ({ s: l.seconds, lift: l.ids.map(id => view.people.get(id).lift) })).filter(l => l.lift.every(v => v !== null))
  const s = all.reduce((a, l) => a + l.s, 0)
  return s ? all.reduce((a, l) => a + l.s * l.lift.reduce((x, v) => x + v, 0), 0) / s : null
}
