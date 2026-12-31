import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { MONO } from '../lib/format.js'
import { withMode } from '../lib/mode.js'
import { useSeasonType } from '../useSeasonType.js'
import Popover from './Popover.jsx'

// The site's pages, in every page's header row: muted links lit under the pointer
// (index.css .site-nav), the one you're on (`at`; a player's page is under PLAYERS) in ink.
// TEAMS and ABOUT each hold two pages, listed in a panel under the pointer (or keyboard
// focus); the name itself opens the first, and is lit on either.
// The leaderboard and team stats keep the playoffs mode, as links from a page in it do (lib/mode.js).
// Careers isn't linked from the site yet, so it's listed only on its own page. A phone's
// bars have no room for the row: there it's one box naming where you are, opening the list.
export default function SiteNav({ at }) {
  const { playoffs, homePath } = useSeasonType()
  const { pathname, search } = useLocation()
  // A panel whose page was just picked stays shut till the pointer leaves it.
  const [shut, setShut] = useState(null)
  const pages = [
    ['players', 'PLAYERS', homePath],
    ['leaderboard', 'LEADERBOARD', withMode('/leaderboard', playoffs)],
    ['team-pages', 'TEAMS', withMode('/teams', playoffs), [['teams', 'TEAM STATS', withMode('/teams', playoffs)], ['units', 'UNITS', '/units']]],
    ['peaks', 'HISTORICAL', withMode('/historical', playoffs)],
    ['about', 'ABOUT', '/lift', [['lift', 'LIFT', '/lift'], ['glossary', 'GLOSSARY', '/glossary']]],
    ...(at === 'careers' ? [['careers', 'CAREERS', pathname + search]] : [])
  ]
  const link = ([id, name, to], close, lit = id === at, style) => (
    <Link key={id} to={to} onClick={close} aria-current={id === at ? 'page' : undefined}
      style={{ display: 'block', fontFamily: MONO, fontSize: 11, letterSpacing: '.1em', whiteSpace: 'nowrap', color: lit ? '#ece8e3' : '#b3ada6', fontWeight: lit ? 700 : 400, ...style }}>{name}</Link>
  )
  const flat = pages.flatMap(p => p[3] || [p])
  return (
    <nav className="site-nav" aria-label="Site" style={{ display: 'flex', alignItems: 'center', flex: 'none' }}>
      <span className="site-nav-row" style={{ display: 'flex', gap: 18 }}>
        {pages.map(p => !p[3] ? link(p) : (
          <span key={p[0]} className={`site-nav-drop${shut === p[0] ? ' shut' : ''}`} onPointerLeave={() => setShut(null)} style={{ position: 'relative' }}>
            {link([p[0], <>{p[1]}<span aria-hidden="true" style={{ display: 'inline-block', marginLeft: 5, fontSize: 6, transform: 'translateY(-2px)', opacity: 0.6 }}>▼</span></>, p[2]], () => setShut(p[0]), p[3].some(s => s[0] === at))}
            <span className="site-nav-panel" style={{ position: 'absolute', top: '100%', left: -13, zIndex: 30, paddingTop: 12 }}>
              <span style={{ display: 'flex', flexDirection: 'column', padding: '4px 0', background: '#1f1d1c', border: '1px solid #837d76', boxShadow: '0 8px 24px rgba(0,0,0,.5)' }}>
                {p[3].map(s => link(s, () => setShut(p[0]), undefined, { padding: '8px 12px', minWidth: 110 }))}
              </span>
            </span>
          </span>
        ))}
      </span>
      <span className="site-nav-menu">
        <Popover name="Pages" minWidth={160} trigger={flat.find(p => p[0] === at)[1]}>{close => flat.map(p => link(p, close))}</Popover>
      </span>
    </nav>
  )
}
