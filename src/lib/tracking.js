// Player tracking reached every arena in 2013-14; these stats are made from it, so a season
// before has none (each starts that season in Ben's file).
const FIRST = '2013-14'
const TRACKED = /^(Drives|Pullup|C&S|Wide Open|Def FGA|Primary Matchup|Positions Guarded|Opp Load|Matchup|Adj Matchup|Time of Poss)/

// The blocks a player's table has no numbers in for that reason: neighbouring tracked stats
// over his seasons before it, in a row (a season he has no values in at all says why itself,
// and parts them). at(row, column): that cell's block, or null; `start` its first column,
// `middle` the row its name goes on (`lift`: half a row up, an even count), `last` its last.
// A stat with any number before then (regular-season Time of Poss %) isn't part of one.
export function preTracking({ seasons, stats }, labels) {
  const before = s => s && s.season < FIRST && !s.empty
  const gone = l => l !== undefined && TRACKED.test(l) && seasons.every((s, i) => !(s.season < FIRST) || !stats[l].vals[i])
  return {
    at(i, c) {
      if (!before(seasons[i]) || !gone(labels[c])) return null
      if (gone(labels[c - 1])) return { start: false }
      let cols = 1
      while (gone(labels[c + cols])) cols++
      let a = i
      while (before(seasons[a - 1])) a--
      let b = i
      while (before(seasons[b + 1])) b++
      return { start: true, cols, middle: i === Math.ceil((a + b) / 2), lift: (b - a) % 2 === 1, last: i === b }
    },
  }
}
