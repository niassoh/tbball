// What each stat label means, in a sentence or two, for the hover definitions (Gloss.jsx)
// and the boards' column-head titles. Keyed by the label as the profile and boards name
// it. Grounded in the sheet's own descriptions (the boards' `desc`), its formulas
// (thinking-bball docs/tracking-data-audit.md) and Ben Taylor's published definitions.
const GLOSSARY = {
  // Impact
  'Off LIFT': 'The offensive half of LIFT: how many points per 100 possessions he adds to a team’s offense, compared with an average player in his place.',
  'Def LIFT': 'The defensive half of LIFT: how many points per 100 possessions he adds to a team’s defense, compared with an average player in his place; above zero is better.',
  'LIFT': 'Lineup Impact from Fit + Talent: how many points per 100 possessions he adds to a team, compared with an average player in his place. It’s about the player, not how well he fits the team he’s on.',
  'LIFT on Tm': 'His LIFT on the team he actually plays for: his impact per 100 possessions with how well he fits his teammates counted.',
  'BPM': 'Backpicks Box Plus-Minus: Ben Taylor’s box-score estimate of a player’s impact, in points per 100 possessions above an average player.',
  'AuPM / g': 'AuPM scaled by his minutes into points per game above average, so heavy minutes count for more.',
  // The sheet's notes have Off and Def swapped (2026-12); its values don't.
  'DP RAPM': 'Thinking Basketball’s adjusted plus-minus, from the scoreboard only: each season anchored to a decaying prior of up to three seasons back, older ones weighing less.',
  'Off DP RAPM': 'The offensive half of DP RAPM: adjusted plus-minus on offense, from the scoreboard only, anchored to a decaying prior of up to three seasons back.',
  'Def DP RAPM': 'The defensive half of DP RAPM: adjusted plus-minus on defense, from the scoreboard only, anchored to a decaying prior of up to three seasons back; above zero is better.',
  'Net On': 'His team’s point differential per 100 possessions while he’s on the floor.',
  'Net On/Off': 'His team’s point differential per 100 possessions with him on the floor, minus with him off it.',
  'Off-ball gravity': 'An estimate of the extra shots at the rim his teammates get per 100 possessions because defenders stay with him on the perimeter (needs 1,500 minutes over the last three seasons).',
  'CORP': 'Championship Odds of a Replacement level Player: the percentage points his season adds to an average team’s chance of winning the title, from his LIFT, the possessions he plays and the games he misses. Over several seasons it adds up. Needs 500 minutes, and appears once a season ends.',

  // Load & Creation
  'Load': 'Offensive Load: how many plays per 100 possessions he’s directly involved in: his shots, free-throw trips and turnovers, plus the shots and assists he creates for teammates.',
  'Load capacity': 'How much Load he can reliably handle when the other creators are on the bench. Well above his Load, he’s scaling back alongside them.',
  'Box Creation': 'An estimate, from the box score, of the open shots he creates for teammates per 100 possessions.',
  'Passer Rating': 'An estimate of his passing ability on a rough 1–10 scale, from his assists, creation and turnovers against how much of the offense he handles.',
  'Time of Poss %': 'The share of his team’s offensive time on the floor that the ball is in his hands (player tracking).',
  'cTOV%': 'Creation-adjusted turnovers: his turnovers as a share of his Load, so a player who handles more of the offense isn’t penalised for simply having the ball more.',
  'Layup Ast%': 'The share of his assists that set up layups, above or below the league’s.',

  // Offense
  'Pts / 75': 'Points per 75 possessions, about a starter’s game, so fast and slow teams compare fairly.',
  'rTS%': 'Relative true shooting: his points per shot attempt (free throws counted) above or below the league average that season.',
  'OBPM': 'The offensive half of BPM: his box-score impact on offense, in points per 100 possessions above average.',
  'ScoreVal': 'Scoring value: an estimate of his impact from scoring alone, in points per 100 possessions above average.',
  'PlayVal': 'Playmaking value: an estimate of his impact from playmaking alone, in points per 100 possessions above average.',
  'ORTG On': 'His team’s points scored per 100 possessions while he’s on the floor.',
  'rOS%': 'Relative overall scoring: true shooting that also counts his scoring turnovers and the misses he rebounds himself, above or below the league that season.',
  'Good:Bad Pass': 'His passing plays (the assists and created shots in his Load) for each bad-pass turnover: 3.7 is 3.7 to 1.',
  'Handle TOV%': 'His lost-ball (ball-handling) turnovers as a share of his Load.',
  'Non-Pass TOV%': 'His turnovers other than bad passes (lost balls, offensive fouls, travels and the like) as a share of his Load.',
  'ORB Val': 'The value of his offensive rebounding, in points per 100 possessions.',
  'ORTG Off': 'His team’s points scored per 100 possessions while he’s off the floor.',
  'ORTG On/Off': 'His team’s points scored per 100 possessions with him on the floor, minus with him off it.',

  // Rim
  'Drives / 36': 'Drives to the basket per 36 minutes (player tracking).',
  'Drives TS%': 'True shooting on his drives: the points his drives produce per shot, free throws counted.',
  'Rim FGA': 'Shot attempts at the rim per 75 possessions.',
  'Rim FG%': 'His field-goal percentage at the rim.',
  'Rim+FT TSA%': 'The share of his true shot attempts that come at the rim or from the free-throw line.',
  'Fouls Drawn': 'Fouls drawn per 75 possessions.',
  'FTA / 75': 'Free-throw attempts per 75 possessions.',
  'FTA : Rim FGA': 'Free-throw attempts for every shot at the rim: how often his attacks end at the line.',
  'Rim Assisted%': 'The share of his made shots at the rim that were assisted.',
  'Rim Impact': 'An estimate of his impact on his own team’s half-court scoring at the rim, including two-shot free throws.',

  // Shooting
  'Midrange FGA': 'Short and long midrange attempts per 75 possessions.',
  'Midrange FG%': 'His field-goal percentage on midrange shots.',
  'rMidrange FG%': 'His midrange field-goal percentage above or below the league average that season.',
  'Wide Open 3s/36': 'Wide-open threes (nearest defender six or more feet away) per 36 minutes (player tracking).',
  'Wide Open 3%': 'His percentage on wide-open threes.',
  'Pullup 3s/36': 'Pull-up threes, shot off his own dribble, per 36 minutes (player tracking).',
  'Pullup 3%': 'His percentage on pull-up threes.',
  'C&S 3s/36': 'Catch-and-shoot threes, shot without a dribble, per 36 minutes (player tracking).',
  'C&S 3%': 'His percentage on catch-and-shoot threes.',
  'FT%': 'His free-throw percentage.',
  '3P%': 'His three-point percentage.',
  'Corner 3 Share': 'The share of his three-point attempts taken from the corners.',
  'Off-Ball Scoring%': 'An estimate of the share of his points from off-ball shots: spot-ups, cuts, lobs, pops, short rolls and putbacks (less precise before 2013-14).',
  'Movement Scoring%': 'An estimate of the share of his points from coming off off-ball screens (less precise before 2013-14; it underrates the heaviest screen users).',

  // Adv Shooting
  'Shooting+': 'The value of his midrange and outside shots to a team’s offense, volume and accuracy both counted: 100 is an average rotation player since 2014, 200 is worth twice that. Free throws aren’t included.',
  'rShooting+': 'Shooting+ against his own season: 100 is that year’s average rotation player, so players from different eras compare fairly.',
  'Outside+': 'The value of his outside shooting, from 17 feet and out (long twos count along with threes): 100 is an average rotation player since 2014.',
  'rOutside+': 'Outside+ against his own season: 100 is that year’s average rotation player.',
  'Midrange+': 'The value of his midrange shooting, from 5 to 16 feet: 100 is an average rotation player since 2014. It’s on a log scale, so 300 is about seven times the value.',
  'rMidrange+': 'Midrange+ against his own season: 100 is that year’s average rotation player.',
  'eSQ': 'Expected shot quality: the effective field-goal percentage an average shooter would get on his shots, from their location, type and the shot clock. High is an easy diet of shots, low a tough one.',
  'Shot making': 'His effective field-goal percentage minus eSQ: how much better he shoots than the quality of his shots predicts.',
  'Late-clock share': 'An estimate of the share of his shots taken in the final 4 seconds of the shot clock.',
  'Late-clock shot making': 'His effective field-goal percentage on late-clock shots above or below what’s expected on them. Noisy, so best read over several seasons.',

  // Defense
  'Def FGA <6ft /36': 'Shots within six feet of the rim he defends as the nearest defender, per 36 minutes (player tracking).',
  'Def FGA Diff%': 'Opponents’ field-goal percentage on those shots minus what they’d be expected to make; below zero, they shoot worse with him there.',
  'Rim Protection Footprint': 'An estimate of his impact on opponents’ half-court scoring at the rim, including two-shot free throws.',
  'Forced TOV': 'Turnovers he forces (steals, charges and offensive fouls drawn) per 75 possessions.',
  'DRTG On': 'Opponents’ points per 100 possessions while he’s on the floor.',
  'DRTG Off': 'Opponents’ points per 100 possessions while he’s off the floor.',
  'DRTG On/Off': 'Opponents’ points per 100 possessions with him on the floor, minus with him off it; below zero, his team defends better with him.',
  'DRB Val': 'The value of his defensive rebounding, in points per 100 possessions above average.',
  'Positions Guarded': 'How many positions he commonly guards, on a 1–5 scale: 1 guards one position all the time, 5 guards each position equally (since 2013-14).',
  'Primary Matchup': 'The position he guards most, on a 1–5 scale from point guard (1) to center (5) (since 2013-14).',
  'Opp Load': 'The average Load of the players he guards: whether he takes on the primary creators or lower-usage threats (since 2013-14).',
  'Matchup BPM': 'The average OBPM of the players he guards: how good his assignments are on offense.',
  'Matchup Scoring': 'How much his primary matchup’s scoring rate (points per 75 half-court possessions) changes against him, against that player’s season-long rate; below zero, they score less (since 2013-14).',
  'Matchup Scoring rPos': 'Matchup Scoring against his position’s average; players who help more tend to look worse (since 2013-14).',
  'Adj Matchup Scoring': 'Matchup Scoring adjusted for his position and how often he helps: the fairest single read of how his matchups score (since 2013-14).',
  'Def FGA <6ft rPos': 'Shots within six feet of the rim he contests as the nearest defender per 36 minutes, over two seasons, against his position’s average (since 2013-14).',
  'Def FGA Diff rPos': 'Opponents’ field-goal percentage on the rim shots he contests, over two seasons, against his position’s average; below zero is better (since 2013-14).',
  'Goaltend%': 'The share of his blocks that are goaltends.',
  'Pass Steals': 'Steals off opponents’ passes per 75 possessions.',
  'Strip Steals': 'Steals off strips and recovered lost balls per 75 possessions.',

  // Team
  'Team Net': 'His team’s point differential per 100 possessions against the league, adjusted for opponent quality and blending the regular season with the playoffs.',
  'Team Off': 'His team’s offense against the league, per 100 possessions, adjusted for opponent quality and blending the regular season with the playoffs.',
  'Team Def': 'His team’s defense against the league, per 100 possessions (lower is better), adjusted for opponent quality and blending the regular season with the playoffs.',
  'Mates Spacing': 'An estimate of the quality of his teammates’ outside shooting: the higher, the more room he has.',

  'Age': 'His age: today’s in the season being played, on February 1 in past seasons.',

  // Trans
  'Trans % of pts': 'The share of his points scored in transition: within 6 seconds of a defensive rebound, a steal or an opponent’s basket, with no stoppage.',
  'Trans pts/75': 'His points in transition (within 6 seconds of winning the ball) per 75 possessions.',
  'Trans TS%': 'His true shooting in transition.',
  'rTrans TS%': 'His true shooting in transition above or below the league’s in transition.',
  'Trans ast/75': 'His assists in transition per 75 possessions.',
  'Trans TOV/75': 'His turnovers in transition per 75 possessions.',
  'Trans FTA/75': 'His free-throw attempts in transition per 75 possessions.',
  'Trans rim att/75': 'His shots at the rim in transition per 75 possessions.',
  'Trans rim FG ast%': 'The share of his made shots at the rim in transition that were assisted.',
  'Trans 3PA/75': 'His three-point attempts in transition per 75 possessions.',

  // Half-court
  'HC pts/75': 'His points in the half court (every possession that isn’t transition) per 75 possessions.',
  'HC TS%': 'His true shooting in the half court.',
  'rHC TS%': 'His true shooting in the half court above or below the league’s in the half court.',
  'HC ast/75': 'His assists in the half court per 75 possessions.',
  'HC TOV/75': 'His turnovers in the half court per 75 possessions.',
  'HC FTA/75': 'His free-throw attempts in the half court per 75 possessions.',
  'HC rim att/75': 'His shots at the rim in the half court per 75 possessions.',
  'HC 3PA/75': 'His three-point attempts in the half court per 75 possessions.',
  'HC load': 'His Load on half-court possessions only.',
  'HC passer rating': 'His Passer Rating on half-court possessions only.',

  // Adj Factors
  'TS% Impact': 'Percentage points he adds to his team’s true shooting, with the other nine players on the floor accounted for and most shooting luck taken out. Three seasons, older ones counting less; 0 is average.',
  'Opp TS% Impact': 'Percentage points he takes off opponents’ true shooting (above zero is good), with the other nine players accounted for and most shooting luck taken out. Three seasons, older ones counting less; 0 is average.',
  'OREB% Impact': 'Percentage points he adds to his team’s offensive rebound rate, with the other nine players accounted for. Three seasons, older ones counting less; 0 is average.',
  'DREB% Impact': 'Percentage points he adds to his team’s defensive rebound rate, with the other nine players accounted for. Three seasons, older ones counting less; 0 is average.',
  'Tm TOV% impact': 'Turnovers per 100 possessions his team avoids because of him (above zero is fewer turnovers), with the other nine players accounted for. Two seasons, the older one counting less; 0 is average.',
  'Opp TOV% impact': 'Opponent turnovers per 100 possessions he adds, with the other nine players accounted for. Two seasons, the older one counting less; 0 is average.',
  'mSQ impact': 'Percentage points he adds to his teammates’ expected effective field-goal percentage: how good their shots are, whether or not they go in. His own shots and all free throws are left out. Three seasons, older ones counting less; 0 is average.'
}

// The boards' single-season tracking columns ("1yr Wide Open 3s/36") mean what their
// rolling-window namesakes do.
export const define = label => GLOSSARY[label.replace(/^1yr /, '')] || null
