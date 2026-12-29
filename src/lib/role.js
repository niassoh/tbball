// Ben's offensive roles (his sheet's Offensive Role): a base role, then any tags after
// " + " ("Secondary Creator (Dual) + Spacer"); a creator's kind is in brackets.

// The Leaderboard's ROLE box says a picked role short.
const SHORT = {
  'Primary Creator': 'Pri Creator',
  'Secondary Creator': 'Sec Creator',
  'Spot-Up Shooter': 'Spot-Up',
  'Movement Shooter': 'Movement',
  'Stretch / Pick-and-Pop': 'Stretch/Pop'
}
// One part of a role without its bracketed kind, as the role filter names it.
export const rolePart = part => part.replace(/ \(.*\)$/, '')
const parts = role => (role ? role.split(' + ').map(rolePart) : [])
export const shortRole = role => (role ? SHORT[parts(role)[0]] || parts(role)[0] : '—')

// What the role filter offers: every part a role can have, the base roles then the tags,
// in one list. A filter keeps a role with that part anywhere in it, so a player is under
// each of his (Movement Shooter: the movement shooters, and the creators who are one too).
export const ROLES = ['Primary Creator', 'Secondary Creator', 'Connector', 'Movement Shooter', 'Spot-Up Shooter', 'Stretch / Pick-and-Pop', 'Mid-Range', 'Post-Up', 'Mixed Scorer', 'Rim Finisher', 'Spacer', 'Off-Ball Finisher', 'Self-Creator', 'Board-Man']
export const hasRole = (role, part) => parts(role).includes(part)

// A row over many seasons: the role he played the most minutes in.
export const mainRole = rows => {
  const mins = new Map()
  for (const p of rows) if (p.role) mins.set(p.role, (mins.get(p.role) || 0) + (p.mp || 0))
  return [...mins].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}
