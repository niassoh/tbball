// Ben's stats glossary (a Claude Doc, exported as HTML) into the Glossary page's content,
// src/lib/glossaryDoc.json, its words kept exactly:
//   node scripts/glossary-doc.mjs "<path to TBNet Stats Glossary.html>"
// What the export can't carry is kept here: the Leaderboard stats each entry opens onto,
// the year-to-year stability values (read off his strip images), the players his
// examples name, who get a face, and the season each mention means.
import { readFileSync, writeFileSync } from 'node:fs'

// Each entry's (and the LIFT section's) stats, by Ben's anchor, as glossary.json names them:
// his sheet has since renamed Rim Scoring Footprint Rim Impact and dropped On-Ball D, Help D
// and their vs pos columns (2026-12-20), then ORB Val, DRB Val and Good:Bad Pass ratio
// (2026-12-31), so those entries open onto Rim Impact and nothing.
const STATS = {
  'lift-how-it-works': ['LIFT', 'Off LIFT', 'Def LIFT'],
  'net-on': ['Net On'], 'net-onoff': ['Net On/Off'], bpm: ['BPM'], aupmg: ['AuPM / g'],
  'dp-rapm': ['DP RAPM', 'Off DP RAPM', 'Def DP RAPM'], 'off-ball-gravity': ['Off-ball gravity'],
  load: ['Load'], 'load-capacity': ['Load capacity'], 'time-of-poss': ['Time of Poss %'], 'box-creation': ['Box Creation'],
  'passer-rating': ['Passer Rating'], 'layup-ast': ['Layup Ast%'], ctov: ['cTOV%'], 'off-ball-scoring': ['Off-Ball Scoring%'],
  'movement-scoring': ['Movement Scoring%'],
  'pts-75': ['Pts / 75'], rts: ['rTS%'], ros: ['rOS%'], obpm: ['OBPM'], 'ortg-on-ortg-off-ortg-onoff': ['ORTG On', 'ORTG Off', 'ORTG On/Off'],
  'scorval-20': ['ScoreVal'], 'playval-20': ['PlayVal'], 'orb-val': [], 'handle-tov': ['Handle TOV%'],
  'non-pass-tov': ['Non-Pass TOV%'], 'goodbad-pass-ratio': [],
  drives36: ['Drives / 36'], 'drives-ts': ['Drives TS%'], 'rim-fga-rim-fg': ['Rim FGA', 'Rim FG%'], 'rimft-tsa': ['Rim+FT TSA%'],
  fd: ['Fouls Drawn'], ftarimfga: ['FTA : Rim FGA'], 'fta-75': ['FTA / 75'], 'astd-layup': ['Rim Assisted%'],
  'rim-scoring-footprint': ['Rim Impact'],
  ft: ['FT%'], '3p': ['3P%'], 'corner-3-share': ['Corner 3 Share'], 'midrange-fga-midrange-fg-midrange-rfg': ['Midrange FGA', 'Midrange FG%', 'rMidrange FG%'],
  'wide-open-3s36-and-wide-open-3': ['Wide Open 3s/36', 'Wide Open 3%'], 'pullup-3s36-and-pullup-3': ['Pullup 3s/36', 'Pullup 3%'],
  'cs-3s36-and-cs-3': ['C&S 3s/36', 'C&S 3%'],
  'shooting-1': ['Shooting+'], outside: ['Outside+'], midrange: ['Midrange+'], 'rshooting-routside-rmid-range': ['rShooting+', 'rOutside+', 'rMidrange+'],
  esq: ['eSQ'], 'shot-making': ['Shot making'], 'late-clock-share': ['Late-clock share'], 'late-clock-shot-making': ['Late-clock shot making'],
  '2yr-def-fga-6-per36': ['Def FGA <6ft /36'], '2yr-def-fga-diff': ['Def FGA Diff%'],
  'pos-2yr-dfga-6-per36-pos-2yr-dfga-diff': ['Def FGA <6ft rPos', 'Def FGA Diff rPos'], ftov: ['Forced TOV'],
  'drtg-on-drtg-off-drtg-onoff': ['DRTG On', 'DRTG Off', 'DRTG On/Off'], 'on-ball-d-d-on-ball-vs-pos': [],
  'help-d-d-help-vs-pos': [], 'drb-val': [], 'rim-protection-footprint': ['Rim Protection Footprint'],
  'primary-matchup': ['Primary Matchup'], 'positions-guarded': ['Positions Guarded'], 'opp-load': ['Opp Load'],
  'matchup-bpm': ['Matchup BPM'], 'matchup-scoring-adjusted-matchup-scoring': ['Matchup Scoring', 'Adj Matchup Scoring'],
  'team-net-team-off-team-def': ['Team Net', 'Team Off', 'Team Def'], age: [], 'mates-spacing': ['Mates Spacing'],
  'trans-of-pts': ['Trans % of pts'], 'trans-pts75-trans-ts-rtrans-ts': ['Trans pts/75', 'Trans TS%', 'rTrans TS%'],
  'trans-ast75-trans-tov75': ['Trans ast/75', 'Trans TOV/75'], 'trans-fta75-trans-rim-att75-trans-3pa75': ['Trans FTA/75', 'Trans rim att/75', 'Trans 3PA/75'],
  'trans-rim-fg-ast': ['Trans rim FG ast%'],
  'hc-pts75-hc-ts-rhc-ts': ['HC pts/75', 'HC TS%', 'rHC TS%'], 'hc-ast75-hc-tov75': ['HC ast/75', 'HC TOV/75'],
  'hc-fta75-hc-rim-att75-hc-3pa75': ['HC FTA/75', 'HC rim att/75', 'HC 3PA/75'], 'hc-load': ['HC load'], 'hc-passer-rating': ['HC passer rating'],
  'offensive-role': [], '3yr-wide-open-pullup-and-cs-columns': []
}

// Year-to-year stability by category, as his strips read (the per-entry strips are rows of these).
const STABILITY = {
  LIFT: [['LIFT', .86], ['LIFT offense', .87], ['LIFT defense', .87]],
  Impact: [['Net On', .50], ['Net On/Off', .36], ['BPM', .78], ['AuPM/g', .65], ['DP RAPM', .85], ['Off DP RAPM', .84], ['Def DP RAPM', .83], ['Off-ball gravity', .88]],
  'Load & Creation': [['Load', .90], ['Load capacity', .94], ['Time of Poss %', .94], ['Box Creation', .92], ['Passer Rating', .85], ['Layup Ast%', .51], ['cTOV%', .75], ['Off-Ball Scoring%', .93], ['Movement Scoring%', .89]],
  Offense: [['Pts 75', .87], ['rTS%', .63], ['rOS%', .62], ['OBPM', .81], ['ORTG On', .66], ['ORTG Off', .62], ['ORTG On/Off', .39], ['ScorVal 2.0', .75], ['PlayVal 2.0', .88], ['ORB Val', .87], ['Handle TOV%', .56], ['Non-Pass TOV%', .77], ['Good:Bad Pass ratio', .86]],
  Rim: [['Drives/36', .92], ['Drives TS%', .31], ['Rim FGA', .89], ['Rim FG%', .62], ['Rim+FT TSA%', .92], ['FD', .88], ['FTA:RimFGA', .78], ['FTA 75', .87], ["Ast'd layup%", .85], ['Rim Scoring Footprint', .82]],
  Shooting: [['FT% (50+ FTA)', .78], ['3P% (82+ 3PA)', .43], ['Corner 3 Share%', .69], ['Midrange FGA', .86], ['Midrange FG%', .54], ['Midrange rFG%', .52], ['Wide Open 3s/36', .84], ['Wide Open 3%', .34], ['Pullup 3s/36', .91], ['Pullup 3%', .27], ['C&S 3s/36', .89], ['C&S 3%', .38]],
  'Adv Shooting': [['Shooting+', .86], ['Outside+', .86], ['Midrange+', .76], ['rShooting+', .86], ['rOutside+', .86], ['rMid-Range+', .76], ['eSQ', .88], ['Shot making', .61], ['Late-clock share', .52], ['Late-clock shot making', .19]],
  Defense: [['2yr Def FGA < 6 per36 (2 seasons)', .95], ['2yr Def FGA Diff% (2 seasons)', .86], ['pos 2yr DFGA < 6 per36 (2 seasons)', .85], ['pos 2yr DFGA Diff% (2 seasons)', .76], ['FTOV', .80], ['DRTG On', .65], ['DRTG Off', .62], ['DRTG On/Off', .28], ['On-Ball D', .74], ['D On-ball vs pos', .64], ['Help D', .76], ['D Help vs pos', .60], ['DRB Val', .90], ['Rim Protection Footprint', .85]],
  'Man Defense': [['Primary Matchup', .98], ['Positions Guarded', .89], ['Opp Load', .84], ['Matchup BPM', .72], ['Matchup Scoring', .67], ['Adjusted Matchup Scoring', .45]],
  Transition: [['Trans % of pts', .77], ['Trans pts/75', .80], ['Trans TS%', .31], ['rTrans TS%', .31], ['Trans ast/75', .87], ['Trans TOV/75', .64], ['Trans FTA/75', .78], ['Trans rim att/75', .81], ['Trans 3PA/75', .87], ['Trans rim FG ast%', .59]],
  'Half-court': [['HC pts/75', .86], ['HC TS%', .66], ['rHC TS%', .63], ['HC ast/75', .90], ['HC TOV/75', .83], ['HC FTA/75', .86], ['HC rim att/75', .90], ['HC 3PA/75', .90], ['HC load', .89], ['HC passer rating', .86]]
}
// The line his strips mark ("the average (.81)"; it is the values' median).
const MARK = 0.81

// The players his text names, as it names them, and their profiles.
const PLAYERS = {
  'LeBron James': 'lebron-james', 'Anthony Davis': 'anthony-davis', 'Draymond Green': 'draymond-green',
  'Stephen Curry': 'stephen-curry', 'Steph Curry': 'stephen-curry', Curry: 'stephen-curry', 'Kevin Durant': 'kevin-durant',
  'Cooper Flagg': 'cooper-flagg', 'Alex Caruso': 'alex-caruso', Wembanyama: 'victor-wembanyama', 'Jokić': 'nikola-jokic',
  'Gilgeous-Alexander': 'shai-gilgeous-alexander', 'Cade Cunningham': 'cade-cunningham', Cunningham: 'cade-cunningham',
  'Luka Dončić': 'luka-doncic', 'Dončić': 'luka-doncic', 'Lou Williams': 'lou-williams', 'Bradley Beal': 'bradley-beal',
  'Isaiah Collier': 'isaiah-collier', 'Deandre Ayton': 'deandre-ayton', 'Duncan Robinson': 'duncan-robinson',
  'Ryan Kalkbrenner': 'ryan-kalkbrenner', 'Klay Thompson': 'klay-thompson', 'Giannis Antetokounmpo': 'giannis-antetokounmpo',
  Antetokounmpo: 'giannis-antetokounmpo', 'Mitchell Robinson': 'mitchell-robinson', 'Tyrese Maxey': 'tyrese-maxey',
  'Deni Avdija': 'deni-avdija', 'Rudy Gobert': 'rudy-gobert', 'Jericho Sims': 'jericho-sims', 'DeMar DeRozan': 'demar-derozan',
  'Luke Kennard': 'luke-kennard', 'Payton Pritchard': 'payton-pritchard', 'Jalen Brunson': 'jalen-brunson', 'Alex Sarr': 'alex-sarr',
  'Isaiah Stewart': 'isaiah-stewart', 'Dru Smith': 'dru-smith', 'Ausar Thompson': 'ausar-thompson', 'Donovan Clingan': 'donovan-clingan',
  Clingan: 'donovan-clingan', 'Jalen Duren': 'jalen-duren', Duren: 'jalen-duren', 'Daniss Jenkins': 'daniss-jenkins',
  'Dyson Daniels': 'dyson-daniels', 'Stephon Castle': 'stephon-castle', 'Josh Okogie': 'josh-okogie'
}
// The season a mention means, as profiles name seasons, so its link opens on it. Ben dates
// a season by the year it ends ("Steph Curry's 2016" is 2015-16); a pair he names as
// teammates, the season they won with that (the Lakers' title; the 73-win Warriors).
// Every number in the entries is from DATA_SEASON, as his opening note says.
const SEASONS = [
  [/Steph Curry’s 2016/, 'stephen-curry', '2015-16'],
  [/2009 to 2010 Kevin Durant/, 'kevin-durant', '2009-10'],
  [/2027 Cooper Flagg/, 'cooper-flagg', '2026-27'],
  [/LeBron James feeding Anthony Davis/, 'lebron-james', '2019-20'],
  [/LeBron James feeding Anthony Davis/, 'anthony-davis', '2019-20'],
  [/Draymond Green finding Steph Curry/, 'draymond-green', '2015-16'],
  [/Draymond Green finding Steph Curry/, 'stephen-curry', '2015-16']
]
const DATA_SEASON = '2025-26'
const NAMED = new RegExp(`(?<!\\p{L})(${Object.keys(PLAYERS).sort((a, b) => b.length - a.length).join('|')})(?!\\p{L})`, 'gu')

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' }
const decode = s => s.replace(/&(#?\w+);/g, (m, e) => ENTITIES[e] ?? (e[0] === '#' ? String.fromCodePoint(Number(e.slice(1))) : m))

// The export's body as a tree: { tag, attrs, kids } and strings. Its markup is regular, so
// a tag scan is enough.
function parse(html) {
  const root = { tag: 'root', attrs: {}, kids: [] }
  const stack = [root]
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>|([^<]+)/g)) {
    const top = stack.at(-1)
    if (m[4] !== undefined) { top.kids.push(decode(m[4])); continue }
    const tag = m[2].toLowerCase()
    if (m[1]) { while (stack.length > 1 && stack.pop().tag !== tag); continue }
    const el = { tag, attrs: Object.fromEntries([...m[3].matchAll(/([\w-]+)="([^"]*)"/g)].map(a => [a[1], decode(a[2])])), kids: [] }
    top.kids.push(el)
    if (tag !== 'img' && tag !== 'br') stack.push(el)
  }
  return root
}

const textOf = n => (typeof n === 'string' ? n : n.kids.map(textOf).join(''))
const find = (n, tag) => (typeof n === 'string' ? null : n.tag === tag ? n : n.kids.reduce((got, k) => got || find(k, tag), null))

// Inline content: strings, ['b', ...], ['i', ...]; spans and a list item's paragraph unwrap,
// and a run of bold (or italic) pieces joins into one.
function inline(kids) {
  const out = []
  for (const k of kids) {
    const items = typeof k === 'string' ? [k]
      : k.tag === 'strong' ? [['b', ...inline(k.kids)]]
        : k.tag === 'em' ? [['i', ...inline(k.kids)]]
          : inline(k.kids)
    for (const it of items) {
      const last = out.at(-1)
      if (typeof it === 'string' && typeof last === 'string') out[out.length - 1] = last + it
      else if (Array.isArray(it) && Array.isArray(last) && it[0] === last[0]) out[out.length - 1] = [last[0], ...merge(last.slice(1), it.slice(1))]
      else out.push(it)
    }
  }
  return out
}
const merge = (a, b) => (typeof a.at(-1) === 'string' && typeof b[0] === 'string' ? [...a.slice(0, -1), a.at(-1) + b[0], ...b.slice(1)] : [...a, ...b])
const trim = items => {
  const out = [...items]
  if (typeof out[0] === 'string') out[0] = out[0].trimStart()
  if (typeof out.at(-1) === 'string') out[out.length - 1] = out.at(-1).trimEnd()
  return out.filter(x => x !== '')
}

// A player's name becomes ['player', slug, name] wherever the text has it (and gets the
// season it means below).
const name = items => items.flatMap(it => {
  if (Array.isArray(it)) return [[it[0], ...name(it.slice(1))]]
  const out = []
  let at = 0
  for (const m of it.matchAll(NAMED)) {
    if (m.index > at) out.push(it.slice(at, m.index))
    out.push(['player', PLAYERS[m[1]], m[1]])
    at = m.index + m[1].length
  }
  if (at < it.length) out.push(it.slice(at))
  return out
})

const rows = new Map(Object.values(STABILITY).flat())
function strip(img, title) {
  const said = img.attrs.alt.replace(/^Year-to-year stability: /, '')
  const labels = STABILITY[said] ? STABILITY[said].map(r => r[0]) : said.split(', ')
  for (const l of labels) if (!rows.has(l)) throw new Error(`No stability value for “${l}” (${img.attrs.alt})`)
  return ['strip', { ...(title && { title }), rows: labels.map(l => [l, rows.get(l)]) }]
}

// One block: ['p' | 'h4' | 'h5', ...inline] (a paragraph that is all bold, or all italic,
// heads what follows), ['ul', items], ['table', head, rows], or a strip.
function block(n) {
  if (n.tag === 'ul') return ['ul', n.kids.filter(k => k.tag === 'li').map(li => name(trim(inline(li.kids))))]
  if (n.tag === 'table') {
    const cells = tr => tr.kids.filter(k => k.tag === 'td' || k.tag === 'th').map(c => trim(inline(c.kids)))
    const trs = tag => n.kids.find(k => k.tag === tag)?.kids.filter(k => k.tag === 'tr') || []
    return ['table', cells(trs('thead')[0]), trs('tbody').map(cells)]
  }
  const img = n.kids.find(k => k.tag === 'img')
  if (img) return strip(img)
  const items = trim(inline(n.kids))
  if (items.length === 1 && Array.isArray(items[0]) && items[0][0] !== 'player') return [items[0][0] === 'b' ? 'h4' : 'h5', ...items[0].slice(1)]
  return ['p', ...name(items)]
}

const html = readFileSync(process.argv[2], 'utf8')
const body = parse(html.match(/<body[^>]*>([\s\S]*)<\/body>/)[1]).kids.filter(k => typeof k !== 'string')

// The table of contents: its first list the long sections (LIFT, Stability), its second the
// categories, each a fold of links to its entries.
const [prose, cats] = body.filter(n => n.tag === 'ul').slice(0, 2)
const proseIds = prose.kids.filter(k => k.tag === 'li').map(li => find(li, 'a').attrs.href.slice(1))
const toc = cats.kids.filter(k => k.tag === 'li').map(li => ({
  name: textOf(find(li, 'summary')),
  links: find(li, 'p').kids.filter(k => k.tag === 'a').map(a => ({ id: a.attrs.href.slice(1), short: textOf(a) }))
}))

// The body after the contents: the opening notes, then h2 sections and h3 entries.
const intro = []
const h2s = new Map()
const entries = new Map()
let into = intro
let held = null
for (const n of body.slice(body.indexOf(cats) + 1)) {
  if (n.tag === 'h2') { const s = { id: n.attrs.id, name: textOf(n), blocks: [] }; h2s.set(s.name, s); into = s.blocks; continue }
  if (n.tag === 'h3') { const e = { id: n.attrs.id, name: textOf(n), blocks: [] }; entries.set(e.id, e); into = e.blocks; continue }
  const b = block(n)
  // A bold line over a strip is the strip's title (the Stability section's categories).
  if (b[0] === 'strip' && held) { into.pop(); into.push(strip(n.kids.find(k => k.tag === 'img'), held)); held = null; continue }
  held = b[0] === 'h4' && b.length === 2 && STABILITY[b[1]] ? b[1] : null
  into.push(b)
}

const used = new Set()
const entry = ({ id, short }) => {
  const e = entries.get(id)
  if (!e) throw new Error(`The contents link to #${id}, which no entry has`)
  if (!(id in STATS)) throw new Error(`No stats listed for entry #${id} (${e.name}); add it to STATS, [] if none`)
  used.add(id)
  return { id, name: e.name, short, stats: STATS[id], blocks: e.blocks }
}
const long = id => {
  const s = [...h2s.values()].find(x => x.id === id)
  return { id, name: s.name, ...(STATS[id] && { stats: STATS[id] }), blocks: s.blocks, entries: [] }
}
const slug = s => s.toLowerCase().replace(/&/g, '').replace(/[^a-z0-9]+/g, '-')
const sections = [
  long(proseIds[0]),
  ...toc.map(g => ({ id: h2s.get(g.name)?.id || slug(g.name), name: g.name, blocks: h2s.get(g.name)?.blocks || [], entries: g.links.map(entry) })),
  ...proseIds.slice(1).map(long)
]
const left = [...entries.keys()].filter(id => !used.has(id))
if (left.length) throw new Error(`Entries the contents don't list: ${left.join(', ')}`)

// Each mention gets its season: a rule's, matched in the paragraph, list item or cell it
// sits in, else `fallback`.
const flat = n => (typeof n === 'string' ? n : n[0] === 'player' ? n[2] : n.slice(1).map(flat).join(''))
const ruled = new Set()
const dateUnit = (items, fallback) => {
  const text = items.map(flat).join('')
  const walk = n => {
    if (!Array.isArray(n)) return
    if (n[0] !== 'player') return n.slice(1).forEach(walk)
    const rule = SEASONS.find(([re, who]) => who === n[1] && re.test(text))
    if (rule) ruled.add(rule)
    const season = rule ? rule[2] : fallback
    if (season) n.push(season)
  }
  items.forEach(walk)
}
const date = (blocks, fallback) => blocks.forEach(b => {
  if (b[0] === 'ul') b[1].forEach(li => dateUnit(li, fallback))
  else if (b[0] === 'table') [b[1], ...b[2]].flat().forEach(c => dateUnit(c, fallback))
  else if (b[0] !== 'strip') dateUnit(b.slice(1), fallback)
})
if (!intro.some(b => flat(b).includes(`in ${DATA_SEASON}`))) throw new Error(`The opening note no longer dates the examples to ${DATA_SEASON}: update DATA_SEASON`)
for (const s of sections) {
  date(s.blocks, null)
  for (const e of s.entries) date(e.blocks, DATA_SEASON)
}
const unused = SEASONS.filter(r => !ruled.has(r))
if (unused.length) throw new Error(`Season rules that match no mention: ${unused.map(r => `${r[0]} ${r[1]}`).join(', ')}`)

const doc = { intro, sections, stability: { mark: MARK, all: [...rows.values()] } }
writeFileSync(new URL('../src/lib/glossaryDoc.json', import.meta.url), `${JSON.stringify(doc)}\n`)
console.log(`${sections.length} sections, ${used.size} entries, ${rows.size} stability values`)
