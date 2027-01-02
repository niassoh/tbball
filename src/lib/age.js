// Ages from a birth date (thinking-bball data/birthdates.json): a season's is his age on
// February 1 of it, Basketball-Reference's convention, or today for a season that hasn't
// reached February yet (the depth chart's).
const YEAR_MS = 365.2425 * 864e5

export const ageIn = (born, season, today = new Date()) => {
  const feb1 = new Date(`${Number(season.slice(0, 4)) + 1}-02-01T00:00:00Z`)
  return (Math.min(feb1, today) - new Date(`${born}T00:00:00Z`)) / YEAR_MS
}

// A Leaderboard document with its rows' ages as Ben's sheet has them (its Age stat), by
// birth date where it has none.
export const sheetAges = (doc, today = new Date()) => {
  const at = doc.labels.indexOf('Age')
  return { ...doc, players: doc.players.map(p => ({ ...p, age: p.v[at] ?? (p.born ? ageIn(p.born, doc.season, today) : p.age) })) }
}

// A Leaderboard row's age as the site writes it, to one decimal, rounded as the Age stat is;
// null without one.
export const rowAge = p => (p.age === null || p.age === undefined ? null : p.age.toFixed(1))

// A span of ages as the season picker writes it: "Age 25", "Ages 25–28".
export const agesText = (a, b) => (a === b ? `Age ${a}` : `Ages ${a}–${b}`)

// A player's age in any season of his career (whole years, by his birth date, else counted
// from the sheet's age in a season he played), for picking his seasons by age; null
// without either.
export const seasonAges = profile => {
  const known = profile.seasons.find(s => s.age !== null && s.age !== undefined)
  if (!profile.bio.born && !known) return null
  const year = season => Number(season.slice(0, 4))
  return season => Math.floor(profile.bio.born ? ageIn(profile.bio.born, season) : known.age + year(season) - year(known.season))
}
