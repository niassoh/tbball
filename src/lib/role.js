// Ben's offensive roles (his sheet's Offensive Role): a base role, then any tags after
// " + " ("Secondary Creator (Dual) + Spacer"); a creator's kind is in brackets.

// The Leaderboard's ROLE column says the base role short; the full role is its hover.
const SHORT = {
  'Primary Creator': 'Pri Creator',
  'Secondary Creator': 'Sec Creator',
  'Spot-Up Shooter': 'Spot-Up',
  'Movement Shooter': 'Movement',
  'Stretch / Pick-and-Pop': 'Stretch/Pop',
  'Mid-Range & Post': 'Mid & Post'
}
const parts = role => (role ? role.split(' + ').map(x => x.replace(/ \(.*\)$/, '')) : [])
export const shortRole = role => (role ? SHORT[parts(role)[0]] || parts(role)[0] : '—')

// What the role filter offers: the base roles, then the tags only a tag can be. A filter
// keeps a role with that part anywhere in it (Movement Shooter: the movement shooters,
// and the creators who are one on the side).
export const ROLES = ['Primary Creator', 'Secondary Creator', 'Connector', 'Movement Shooter', 'Spot-Up Shooter', 'Stretch / Pick-and-Pop', 'Mid-Range & Post', 'Rim Finisher']
export const TAGS = ['Spacer', 'Off-Ball Finisher', 'Self-Creator', 'Board-Man']
export const hasRole = (role, part) => parts(role).includes(part)

// A row over many seasons: the role he played the most minutes in.
export const mainRole = rows => {
  const mins = new Map()
  for (const p of rows) if (p.role) mins.set(p.role, (mins.get(p.role) || 0) + (p.mp || 0))
  return [...mins].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}
