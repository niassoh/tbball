# Changelog

What's on the test site (https://niassoh.github.io/tbball-test/) and not on prod yet sits under "On test". When something ships, its line moves under a "Shipped" heading with the ship date, newest first, below "On test". One line per thing to check, written to paste into Slack as is.

## On test

- Leaderboard: click AGE, GP or MIN to sort by it, either way round
- Leaderboard: each player's team and position sit on a small line under his name in place of two columns, so more stats fit
- Leaderboard: players an initial wouldn't tell apart get more of the first name (Aus. Thompson, Amen Thompson), and every name fits
- HISTORICAL, a new page (Historical LIFT): every player since 1964-65 by his best season, his best 3, 5 or 7 seasons in a row, or his career, from Ben's historical LIFT (hLIFT), beside the published LIFT, CORP and the box score. In brackets, where he ranked in the league over those seasons. Point at a player and the header's faces turn to him, with his career beside them, the seasons his row is of lit; click him for every season he has, each opening his page there from 1996-97; click a column to rank by each player's best in it, again to turn it round. Regular season (1,000+ minutes; 8,000+ a career) or playoffs (200+; 1,500+), all time or by decade (the 2010s start with 2009-10), and a search that also finds those under the minutes. With no one pointed at, a soft band of colour glides over the three faces, each one's career glowing as it passes. The address keeps the sort, games, decade and length, so any view can be linked to
- Leaderboard and Team stats: PEAK, beside SINGLE and COMBINED when more than one season is picked. Each player (or team) shows at his best season in the stat the table is sorted by, so sorting by another stat can show another season
- Leaderboard, Team stats and Units: redesigned controls. What's on the board reads as a line of dropdowns, the stat categories are one row of tabs over the table, and the last 30 days, regular season and playoffs are one choice. Windows over 1000px wide only. The Leaderboard and Players searches match. A pick never moves the controls after it, and the team list shows logos
- Team stats: a REG SEASON / PLAYOFFS switch, as on the Leaderboard. The sixteen playoff teams of every postseason since 1997, with spans, runs and Δ VS REG (playoffs minus regular season). The team card has a Playoffs section in place of Splits; its depth chart and units are still the regular season's
- Team stats: the table drags sideways (or use the bar along its foot), and the team names stay put
- Team stats: the table's rows are logo and name, without the three-letter code
- Player page: click a role to open the Leaderboard on that season with that role picked
- Leaderboard and Careers: the role filters have Mid-Range, Post-Up and Mixed Scorer, which weren't findable (they had an old Mid-Range & Post, which matched no one)
- Units: the ROLES view is gone
- Team stats: picking 3, 5 or 7-year RUNS no longer blanks the page. A run now needs the team in every one of its seasons
- Playoffs: Trans and Half-court for every postseason since 1997, and Time of Poss %, Drives and the pullup, catch-and-shoot and wide open 3s from 2013-14
- Team stats: Ben's 12/29 file for every past season. Most ratings have moved a little; home and away, v Good/Bad and adjusted ratings more
- Leaderboard: column names no longer lose their last word (LIFT on Tm read LIFT on)
- New category from Ben's file, Adj Factors: how much a player moves his team's (and opponents') shooting, rebounding, turnovers and shot quality. On the Leaderboard, the player page and the Glossary
- CORP (Impact): the title odds a season adds to an average team. Over several seasons it adds up instead of averaging: spans, runs, the career row, Careers. Blank until a season ends, so none for 2026-27
- Player categories now come straight from Ben's file: Transition is named Trans, and Team has Age
- Traded players: '2 TM' on the Leaderboard (a season or a span) and on the player page opens into a row per team. With a TEAM picked, the Leaderboard shows a player's numbers with that team alone. LIFT, role and a few others aren't worked out by team
- Playoffs: LIFT, Off LIFT and Def LIFT, for every postseason since 1997. Over several years they're the LIFT model's own run on those years, not the seasons averaged.
- Team stats: Adjusted Win Pace and Projected Wins take the place of LA Bayes Win-pace, and the Healthy group has each team's pace at full strength and as it is now. This season only; past seasons sort by Net
- Team stats: how a team scores and defends after a stop, a make or a set had offense and defense swapped in past seasons; fixed. Play types now start in 2014-15 and Opp Wide Open 3s in 2013-14, the first seasons with real numbers
- New numbers from Ben for every season: LIFT and other impact stats have moved, by about 0.3 for LIFT
- Offensive roles have icons, beside the role's name on the player card, the profile, the Leaderboard's ROLE filter and Careers
- Leaderboard on a phone: the season, category and Filters buttons share one line (Category sat on a second)
- Player profile and Leaderboard: every stat column now shows its definition on hover (or a tap on the profile). LIFT, Adv Shooting, Transition, Half-court and a few others had none on the profile
- Player profile on a phone: the sections (Footprint, Impact, Offense …) are one box naming the open one; tap it for the full list. They took up several lines at the top of the screen
- Shot zones vs SEASON: PTS / 75 no longer goes blank for every current player when the nightly lineup pull fails; it's a close estimate until the next good pull
- Shot zones open on the LEAGUE view (was SEASON); playoff maps, which have no league view, still open on their own
- Player profile in playoffs: no more gap between the season rail and the cards when the side card runs taller
- Leaderboard: the player card's × is the same height as Full profile beside it (it read oversized), and the chart's widen/narrow arrows on its left edge are taller and brighter
- Team chart: the mixed corners' labels are colored by half, GOOD in blue and BAD in orange (BAD O · GOOD D, GOOD O · BAD D)
- Team stats go back to 1996-97 (were 2013-14 on), from Ben's team export. Moved franchises show under their names then: SuperSonics, Vancouver Grizzlies, New Jersey Nets, the 1996-2002 Hornets, the New Orleans/Oklahoma City Hornets; Charlotte is the Bobcats before 2014-15 and Washington the Bullets in 1996-97. Team units (the card's units and the Units page) stay 2013-14 on; an older card says "No units for this season".
- Δ VS PREV over a combined span sets it against as many seasons before it, and only when all of them are on the site (a 10-season span first gets it starting 2006-07). Greyed, its hover says why (with 1996-97 picked: no season before it). Same on the Leaderboard and Team stats
- Shot zones on a player's Last 30 Days card can switch to LEAGUE: this season against the rest of the league (on a past season's card, that season against the rest of the league). PTS / 75 there sets his against the average player's, so it shows who scores the most from a zone, volume included
- Phone: tapping a player (or a team) opens its card with × and Full profile showing; the page header was drawing over them
- Player stats are now exactly the columns in Ben's sheet, in his order. Impact runs Off LIFT, Def LIFT, LIFT, LIFT on Tm (Lineup LIFT is gone). Rim Scoring Footprint is now Rim Impact. On-Ball D, Help D, D On-ball vs pos, D Help vs pos, rRim2FT and Rim2FT are gone. The shooting splits run Pullup, C&S, Wide Open
- Every past player season (1996-97 to 2025-26) is reloaded from Ben's reworked export, so LIFT and other values changed (Jokić's 2025-26 LIFT is now 8.9, was 11.1). The LIFT page's carryover chart now matches his text: LIFT .86, offense .87, defense .88
- Team stats: Ben's new team sheet. Categories are Overview, Offense, Defense, Off Playtype, Def Playtype, Home-Away, v Good/Bad, O after D, D after O, Poss Game, Health and Last Month, adding transition, first-chance offense, defensive play types, rebounding and turnover margins, and health. Every season from 2013-14 is in his new layout, and the season being played is pulled from his sheet each day. The league average row is the average of the 30 teams
- Team card: play types show points per play as PPC (Ben's name), and Transition replaces Half court in the Offense list
- Nav: TEAMS and ABOUT open a small menu on hover. TEAMS holds Team stats and Units, each its own page; ABOUT (was GLOSSARY) holds LIFT and Glossary
- LIFT page (ABOUT › LIFT): Ben's LIFT essay as an article. Under its stability claim, a chart of every player's LIFT one season against the next, with the correlation worked out live for LIFT, offense, defense and BPM. Filter by minutes and seasons; hover a dot for the player, click for his profile at that season
- About pages: a player named in the text links to the season it means (Steph Curry's 2016 opens his 2015-16)
- Careers (unlisted, at /careers): an explorer in the side panel to browse every career by offensive role, each with its count, sorted by best 3 year (his best three seasons in a row), 1 year or recent. Hovering a card previews it on the chart without moving the axes; clicking a charted player's card takes him off. The chart opens on LIFT, smoothed over three years. Each line ends in the player's face (the Leaderboard chart's round headshot, smaller) instead of his name
- Percentiles: the profile's card and the Leaderboard's player card show Ben's Percentile Displays, 21 stats: Impact (LIFT, DP RAPM, AuPM / g, BPM, Net On, Net On/Off), Offense (Off LIFT, OBPM, Pts / 75, rTS%, Load, Time of Poss %, Passer Rating, Outside+) and Defense (Def LIFT, Rim Protection Footprint, DRTG On, DRTG On/Off, Forced TOV, Def FGA <6ft /36, Def FGA Diff%). The player card lists them under small Impact, Offense and Defense headings, and its three top numbers lead with LIFT instead of BPM. On the profile's card, Rim Protection Footprint and Def FGA <6ft /36 read Rim Protection and Def FGA <6ft so the bars keep their width; hover for the full name and its definition
- Glossary (ABOUT › GLOSSARY): every stat from Ben's stats glossary with its one-line definition, searchable. Open a stat for his "How to use it", this season's league average, the top 10% line and the record, plus its five best 3-, 5- or 7-year runs with headshots. Each category links to the Leaderboard opened on it
- Ben's reworked DEV sheet: Fit is retired and Transition and Half-court are new categories (20 stats), with DP RAPM, Off-ball gravity, rim footprints and the absolute and relative Shooting+, Outside+ and Midrange+. AuPM, MESH, the Fit and Star Fit stats, assisted shares and Little Things are gone. Every past season comes from his backfill in the new layout
- Stats round the way Ben's sheet says (Adv Shooting's + stats are whole numbers)
- Glossary notes keep their % signs (11 notes lost one, e.g. Time of Poss)
- Leaderboard chart: the » hide button and the minutes/median legend are gone; axis names are easier to read
- Leaderboard: mark players on the chart. Click a player's headshot in the table and his face replaces his dot on the chart (ringed in his dot's color, no name labels; hover for the name). Click again to unmark, or clear them all from the chip in the chart's corner
- Leaderboard: a small ‹ › tab on the chart's left edge. ‹ widens the chart to two-thirds of the board, › narrows it back, then folds it away. Hidden on narrow screens, where the chart sits under the table
- Teams: new Units page (TEAMS › UNITS). Every team's best 2- to 5-man units, sortable by net, ORTG, DRTG and the four factors, with a MIN filter
- Units: net is now ORTG minus DRTG, matching pbpstats and Lonestar
- Units card: players run guards to centers in Guards / Forwards / Centers lanes (from the sheet's position estimate that season), so each row's dots show the lineup's shape. New SIZE column (average position, 1 PG to 5 C) sorts small-ball to big
- Units card: click a player's face for only the units with him, again for units without him, again to clear. Picks stack and stay when you switch between 2- and 5-man
- Leaderboard: on a laptop, controls fit on one line with a smaller chart
- Leaderboard card: footprint badges now show on small samples, marked SMALL SAMPLE. A quiet "none notable" line when there's nothing to show
- Profile: games and minutes for the season in the bio header (GP · MIN)
- Profile Footprint tab: small-sample swings light up too, marked SMALL SAMPLE
- Ben's new stats sheet (DEV): every regular season 2000-01 to 2026-27 now comes from it, with 22 new stats (matchup defense, steal types, assisted shares, ORTG/DRTG off and on/off, off-ball and movement scoring, rim assisted %), each with a definition. FTA is now per 75. Touches per drive is gone (hidden in Ben's sheet)
- Leaderboard: opens filtered to the top 50% by minutes (one playoff season stays at 75%)
- Salaries: Leaderboard chart can plot Salary or Salary % Cap (Player group in the axis picker, chart only)
- Salaries: 2026-27 now has this summer's signings and rookies (LeBron, John Collins, AJ Dybantsa and about 130 more). Two-way contracts still show none
- Leaderboard chart: TREND (off by default) draws one straight least-squares line over the chart, drawing in left to right, with its r at the line's end. Nothing else moves. TEAMS and TREND are toggles with icons and work together
- Data: past seasons (2000-01 to 2025-26) re-pulled to include low-minute players; on/off and AuPM re-pulled; 2013-14 BPM and rTS% filled in
- Ben's new metrics: every season 1996-97 to 2026-27 from his Format tab, 43 new stats including LIFT (overall, offense, defense, lineup), Fit, and ScoreVal and PlayVal 2.0. 1996-97 to 1999-00 are now full seasons with every stat
- Leaderboard and profile: Ben's stat categories (Impact, Load & Creation, Offense, Rim, Shooting, Adv Shooting, Defense, Man Defense, Team, Transition, Half-court) as a compact row of tabs. When they don't fit, one CATEGORY box sits in the controls row
- Offensive role: hover a player's position on the Leaderboard to see it, or filter by it with ROLE (a player with several parts to his role shows under each). The profile header hover shows the season's role where the salary was
- LIFT is the headline number: the Leaderboard opens sorted by LIFT with its chart on Off LIFT vs Def LIFT, and the Players page ranks everyone by his peak LIFT season (CURRENT by this season's LIFT, team pages too)
- Leaderboard: top row controls say what they do (Minutes Top 50% with the minutes cutoff, All teams, All roles, player name search). On a phone the filters fold behind a FILTERS button
- Ages show one decimal everywhere (22.9)
- Leaderboard: the playoffs and the last 30 days don't have Ben's new stats yet (LIFT among them), so their columns are empty there, those boards sort by BPM, and a category with nothing to show greys out

## Shipped 2026-11-09

- Leaderboard chart: multi-season runs plot every player at his peak, all dots shown. Hover a player to see his other seasons as a trail
- Leaderboard chart: hovering is much faster, about 6 ms a hover instead of 40
