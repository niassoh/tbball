// Playoffs minus regular season, or a regular season minus the one before: a checkbox in the
// DISPLAY end of a board's tab bar (index.css .lb-cats), lit in the accent while on; off
// (greyed, in its place) where there's nothing to set against. VS REG is held to VS PREV's
// width, so a switch of mode moves nothing; on a phone it reads Δ alone (index.css .lb-vs).
// `who`: whose seasons the tip names, a player's (the Leaderboard) or a team's.
export default function DeltaToggle({ on, set, disabled, playoffs, who = 'player' }) {
  const tip = playoffs ? "Each player's playoffs minus his regular season" : who === 'team' ? "Each team's season minus its season before" : "Each player's season minus his season before"
  return (
    <button type="button" className="lb-cat" aria-pressed={on} aria-label={playoffs ? 'Δ vs regular season' : 'Δ vs previous season'} disabled={disabled} onClick={() => set(!on)} title={tip}
      style={{ gap: 7, boxShadow: 'none', color: on ? 'var(--accent)' : undefined, opacity: disabled ? 0.35 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}>
      <span aria-hidden="true" style={{ width: 8, height: 8, border: '1px solid currentColor', background: on ? 'currentColor' : 'transparent' }} />
      Δ<span className="lb-vs" style={{ minWidth: '4.8em' }}>VS {playoffs ? 'REG' : 'PREV'}</span>
    </button>
  )
}
