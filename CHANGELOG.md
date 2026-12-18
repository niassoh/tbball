# Changelog

What's on the test site (https://niassoh.github.io/tbball-test/) and not on prod yet sits under "On test". When something ships, its line moves under a "Shipped" heading with the ship date, newest first, below "On test". One line per thing to check, written to paste into Slack as is.

## On test

- Leaderboard: mark players on the chart. Click a player's headshot in the table and his face replaces his dot on the chart (ringed in his dot's color, no name labels; hover for the name). Click again to unmark, or clear them all from the chip in the chart's corner
- Leaderboard: a small ‹ › tab on the chart's left edge. ‹ widens the chart to two-thirds of the board, › narrows it back, then folds it away. Hidden on narrow screens, where the chart sits under the table
- Teams: new UNITS view (TEAMS | UNITS switch). Every team's best 2- to 5-man units, sortable by net, ORTG, DRTG and the four factors, with a MIN filter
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
- Leaderboard chart: new TREND button (off by default) draws a straight least-squares line, with its r by the legend (the axes go linear while it's on), and colors every player by how far above or below it he sits, naming the 5 best and 5 worst, with the best and worst under the chart. Works for any two stats; with Salary or Salary % Cap on an axis it shows the best and worst value contracts (salary counts as a cost)
- Data: past seasons (2000-01 to 2025-26) re-pulled to include low-minute players; on/off and AuPM re-pulled; 2013-14 BPM and rTS% filled in
- Ben's new metrics: every season 1996-97 to 2026-27 from his Format tab, 43 new stats including LIFT (overall, offense, defense, lineup), Fit, and ScoreVal and PlayVal 2.0. 1996-97 to 1999-00 are now full seasons with every stat
- Leaderboard and profile: Ben's ten stat categories (Impact, Fit, Load & Creation, Offense, Rim, Shooting, Adv Shooting, Defense, Man Defense, Team) as one row of tabs, lined up with the table. On a narrower screen they fold into one CATEGORY box
- Offensive role: hover a player's position on the Leaderboard to see it, or filter by it with ROLE (a player with several parts to his role shows under each). The profile header hover shows the season's role where the salary was
- LIFT is the headline number: the Leaderboard opens sorted by LIFT with its chart on Off LIFT vs Def LIFT, and the Players page ranks everyone by his peak LIFT season (CURRENT by this season's LIFT, team pages too)
- Leaderboard: top row controls say what they do (Minutes Top 50% with the minutes cutoff, All teams, All roles, player name search). On a phone the filters fold behind a FILTERS button
- Ages show one decimal everywhere (22.9)
- Leaderboard: the playoffs and the last 30 days don't have Ben's new stats yet (LIFT among them), so their columns are empty there, those boards sort by BPM, and a category with nothing to show greys out

## Shipped 2026-11-09

- Leaderboard chart: multi-season runs plot every player at his peak, all dots shown. Hover a player to see his other seasons as a trail
- Leaderboard chart: hovering is much faster, about 6 ms a hover instead of 40
