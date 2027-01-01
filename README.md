# Thinking Basketball — Player Profile

React (Vite) implementation of `design_handoff_player_profile/Player Profile v3.dc.html`
from the thinking-bball repo. All data comes from that repo's API:

- `GET /api/profiles` — player index (search page)
- `GET /api/profile/:slug` — one player's profile document
- `GET /api/teams` — every team with nickname and depth chart, for the team switcher (header
  logo: a team's logo opens its card on the Team board in the season being viewed), the team
  card's depth chart in the season it's for, and team results in the top-bar search, which
  open the player in the viewed player's depth slot on the picked team (`src/lib/depth.js`)
- `/assets/players/webp/<slug>-<size>.webp?v=<headshotVersion>` — generated portraits (the
  version comes with each player from the API and changes when a portrait is replaced)
- `/assets/players/nba/<slug>-<size>.webp?v=<headshotVersion>` — for players without a
  portrait, NBA.com's headshot styled toward the portraits; the API's `headshot` says which
  (`'portrait'`, `'nba'` or `null`)

Players with neither show the logo's head in a jersey of their team's colour
(`src/components/NoFace.jsx`; colors in `src/lib/teams.js`), grey where a franchise has none.
Chart marks and the face-only unit rows keep initials, the only thing naming him there.

## Run

```sh
npm install
VITE_API_BASE=http://localhost:8080 npm run dev   # thinking-bball: PORT=8080 node index.js
npm test                                            # vitest: src/lib
npm run build
```

`VITE_API_BASE` defaults to `http://localhost:8080`.

## Deploy (GitHub Pages, static)

The public site has no server: thinking-bball's `npm run export:static` writes the API's
documents as files into `public/` (`api/profile/<slug>.json`, `api/profiles.json`,
`api/teams.json`, `api/distribution/<stat key>.json`, `api/lineups-league.json`, and the
100/400px headshots under `assets/players/`). A build with `VITE_STATIC=1` reads those
instead of the API, under the base path `VITE_BASE`.

```sh
# in thinking-bball, after a data pull
npm run export:static -- --out ../thinking-bball-profile/public
# here: preview the static build as Pages serves it
VITE_STATIC=1 npm run build && cp dist/index.html dist/404.html
npx vite preview
```

Pushing `main` runs `.github/workflows/pages.yml`, which tests, checks out thinking-bball
with a read-only deploy key (secret `BACKEND_DEPLOY_KEY`), exports its data into `public/`
as above (not committed here: `.gitignore`; about half an hour, so a thinking-bball commit
already exported restores its export from the Actions cache instead, and an app-only deploy
takes a few minutes), builds and publishes to
https://data.thinkingbasketball.net/ (repo `niassoh/tbball`'s Pages custom domain; the DNS
is thinkingbasketball.net's, on SiteGround). Old niassoh.github.io/tbball/ links redirect there.
thinking-bball's nightly run dispatches it after committing new data (its
`docs/daily-pipeline-requirements.md`). `dist/404.html` is a copy of the app so deep links
(`/player/<slug>`) work on Pages.

## Patron gate

Every page sits behind a soft gate (`src/components/Gate.jsx`, `src/lib/pass.js`). thinkingbasketball.net's
Daily Board (WordPress, locked by the Patreon plugin) sends a patron to `/#pass=<token>`, a JWT signed ES256
with a key kept in WordPress (`{ sub, tier, exp }`, 7 days). The site verifies it with the public key in
`pass.js`, keeps it in localStorage, and without one shows a note linking to the Daily Board. Typing
`tbadmin` on that note opens a password field for admin access (kept a year; `pass.js` holds only the
password's SHA-256). The data files themselves stay public. The gate is off on this machine (localhost) and in
a build with `VITE_OPEN=1` (the test site).

## Layout

- `src/lib/` — pure logic ported from the design (percentile colors, chart geometry, shot-zone map) and season-span averages (`span.js`: minutes-weighted, shooting % attempts-weighted; used by the stat tables' drag-to-average and career rows); unit tested.
- `src/components/` — one component per design section.
- Stat definitions: `src/lib/glossary.js` maps each stat label to a one- or two-sentence definition. `Gloss.jsx` shows it at once on hover, focus or tap over the profile's percentile and recent-shift cards, the stat tables' column heads and chart titles, and the Leaderboard player card. The Leaderboard's column heads keep their native title, now read from the glossary (falling back to the sheet's `desc`).
- Routes: `/` player search (by LIFT throughout. ALL-TIME: each player as his best 800+ minute season, by peak LIFT; a team's logo, every 800+ minute season of its franchise's at 4+ LIFT (from the 31 season boards, `TILE_LIFT`), each player once by his best season there, headed by its year, his other such seasons a collection behind it (its key, the count and span, opens them as a row of tiles), then everyone else with an 800+ minute season there, once by his best there, in decade columns or, switched, one all-time list, a face on every row, `src/lib/library.js`. CURRENT: active players by this season's LIFT, or a team's current players the same way), `/player/:slug` profile, `/historical` (`/peaks`, its first address, forwards) HISTORICAL in the nav, Historical LIFT: every player since 1954-55, the ABA's included, by his best season, his best 3, 5 or 7 running (years missed or under the minutes passed over) or his career in the column it's sorted by, each stat ranked in its league and every season he has opened under him (`src/Peaks.jsx`, `src/lib/peaks.js`; Ben's historical LIFT, hLIFT, from `src/data/peaks.json`, which `scripts/peaks-data.mjs` writes from his CSV; runs are averaged by minutes, and a career's or several playoffs' hLIFT is his own value for those years where the file has one (`ready`); players the site has no portrait of show NBA.com's photo, the ones it has listed by `scripts/peaks-photos.py`, unless `src/portraits/<first-last>.webp` holds one of ours; 1,000+ minutes a season and 8,000+ a career, 200+ and 1,500+ in the playoffs; anyone under them by search; a decade starts with the season that ends in its first year), `/leaderboard` leaderboard (`?season=2024-25&role=Connector` opens on that season with that role picked, as a profile's role does; here and on `/teams` and `/units` the redesigned controls show in windows over 1000px wide, `src/useNewNav.js`; sorted by LIFT to begin with, or the next Impact stat with values where a board has none (the last 30 days); a traded player's '2 TM' opens into a row per team, and a TEAM picked shows him with that team alone, `lib/board.js` `rowOn`; playoff LIFT over a span is the model's own, `lib/span.js` `liftOver`; on a board of runs, or of every season in a span, its chart draws each player once, at his peak for its two stats, every filtered player live, his other rows traced in season order as his dot or row is hovered; PLAYERS | TEAMS beside RAW | PCTL (`?teams`) turns the rows into teams (`lib/board.js` `teamBoard`: the players averaged by minutes, shooting by attempts too), ranked and shaded among the teams, a click opening a team's players, and groups the chart's players by team, each player's dot falling into his team as it turns on: each team's logo at its row's values (a player who moved counts for each of his teams by his minutes there, a season he was traded in split evenly between its teams), the team under the pointer (a player's dot or row does nothing there) lit with a line to each of its players as heavy as his share of the team's minutes, each his small face on his point and his initials under it with that share, laid out so none overlaps, one pushed off his point joined to a small square there by a hairline; initials teammates share run on into the surname or first name, a missing photo hatched; a click keeps it lit, `components/LeaderScatter.jsx`), `/teams` team board (each season 1996-97 on from the team sheet, its franchises since moved by their codes then (SEA, VAN, NJN, CHH, NOH, NOK); units, on its cards and the Units page, 2013-14 on (`teamboard/index.json` `units`); the latest first; the Leaderboard's season picker for a span, a row per team-season or one per team combined, or every team's 3, 5 or 7-season runs, `src/lib/teamboard.js` `boardOver`; the chart plots ORTG × DRTG or any two stats picked (X and Y, as the Leaderboard's); over many seasons rORTG × rDRTG, each row a square, the best six franchises' logos, a row's franchise drawn as its arc on hover: thinking-bball `lib/teamboard.js`, `api/teamboard/{index,<season>}.json`, and under `api/playoffs/` for playoffs mode, each postseason's sixteen teams, whose Δ is against their regular season; `Δ VS PREV` in its header sets each season against the one before, or a combined span against as many seasons before it (greyed, its tip saying why, until there are that many; so too the Leaderboard's), `teamChange`; a team's card heads with its deep playoff runs as trophies (the title gold, a lost Finals silver, a lost conference finals bronze; a span's each by its year, the series on hover; `teamboard/<season>.json` `playoffs`, `lib/teamboard.js` `trophiesOf`) and ends on its depth chart (today's from ESPN in the current season, else the season's rotation, `api/teamunits/<season>.json` `rotations`) over its units, each player linking to his page at that season; `?season=2018-19&team=PHI` opens on that season with that card open, as a player page's depth-chart team name does), `/units` the teams' units over the same seasons (`?team=PHI` opens that team's), `/lift` Ben's LIFT essay (its stability claim on a chart of every player's LIFT one season against the next, the correlation worked out live under minutes and season filters, `components/Carryover.jsx` from the backend's `api/carryover.json`), `/glossary` his stats glossary (both `src/Glossary.jsx`, from `src/lib/glossaryDoc.json`), `/careers` career trajectories (not linked from the site yet; reach it by URL). Every page's header row carries PLAYERS · LEADERBOARD · TEAMS (Team stats, Units) · ABOUT (LIFT, Glossary) (`components/SiteNav.jsx`, the page you're on in ink, TEAMS and ABOUT opening a panel of their two under the pointer; under 1000px a box that opens them), after the logo at the same spot on every page: each header row is one height (`--head-h`, index.css); the home page's big search fills the rest of its row past a hairline.
- Tours (`src/components/Tour.jsx`): a TOUR button in the Footprint and Lonestar section headers and the Leaderboard's controls row walks through the feature, a cutout on one control or datapoint at a time with a callout card under it. Each step says what the part is in general, then shows it on a worked example. Steps are data (target selector, caption with its takeaway in `**…**`, an optional worked sum revealed a term at a time, the example, optional action); the profile tours' example tile or row is the player's own (`tourExample` in `lib/footprint.js` and `lib/lonestar.js`), and the Leaderboard's wanders through five-year scoring runs (it sets the board to 5-season runs ranked by ScoreVal and names the run on top), then points out regular season or playoffs, Δ VS PREV, the last 30 days, the team filter and the chart's TEAMS.
- `/careers` builds every career from the 30 season boards (`lib/careers.js`, once a session per season type, about 2 MB gzipped). Its state lives in the URL: `?p=slug,slug,slug&x=age|season|career&y=<stat>&scale=pctl&smooth=1` (defaults left out: career year across, LIFT, raw, 3Y), plus `?playoffs`. Players are chosen in the explorer, which takes the side panel (open with no one on the chart, + ADD PLAYER or a player's name to swap him): every career on the boards by offensive role (his main one, `lib/role.js`), the era he played in, the shape of his career in the stat up the side (early or late peak, elite prime, longevity, rising: `lib/careers.js` `SHAPES`) and, from a player on the chart, the careers most like his (nearest percentiles across every stat, `alikeOf`) or his teammates (`teammatesOf`), each lens counting what it would leave, and a search across everyone; best first by default by his best three seasons in a row, as one season can be a fluke. A career under the pointer is drawn on the chart as it would go in, inside the frame the chart's own players set (`CareerChart` `frame`), so nothing else on it moves; a card for a player on the chart takes him off.

## Differences from the design reference

- The shift card ("Recent Shift") uses **the last 30 days of the season vs. the rest** (one league-wide window), not last 15 games; the subheader shows how many games that is for the player.
- The Career "Gravity" cell shows ORTG On / DRTG On per season (the data the handoff specifies); the design's rim-points copy and hard-coded historical peaks are not used.
- WOWY covers the latest season with the current team rather than career.
- Careers (not in the design reference): up to six players: the first is green, the rest quieter lilac, sand, teal, pink and brown (no greys), all kept clear of the site's blue (better), orange (worse) and the playoffs' gold. A colour names a player, not better/worse; better is shown by position only, and the league band is neutral grey. Its 3Y smoothing is centred (a season and those either side), unlike the profile's trailing ROLLING 3-YR, so peaks stay in their year. Ages come from birth dates only, so players without one (mostly pre-1996 careers and this season's rookies) are left out of the age view; careers already under way in 1996-97 have no year of career.
- Draft and jersey number are omitted from the bio line; stats without a data source (Matchup DFG% Diff, Pts / 100 Allowed) are hidden.
