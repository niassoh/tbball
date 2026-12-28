// A static profile holds each teammate once (`people`), its lineups' `mates` and own `people`
// (by id) their places in it (thinking-bball scripts/export-static.js packPeople): put them back, in place.
export const unpackPeople = doc => {
  if (!doc || !doc.people) return doc
  const { people } = doc
  const walk = x => {
    if (!x || typeof x !== 'object') return
    if (Array.isArray(x.mates)) x.mates = x.mates.map(i => people[i])
    if (x.people) for (const id of Object.keys(x.people)) x.people[id] = people[x.people[id]]
    for (const [k, v] of Object.entries(x)) if (k !== 'mates' && k !== 'people') walk(v)
  }
  delete doc.people
  walk(doc)
  return doc
}
