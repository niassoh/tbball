import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MONO } from '../lib/format.js'

const INK = '#ece8e3'
const DIM = '#a09a93'
const EDGE = '#544f4b'
// The space a panel keeps from the screen's edges.
const GUTTER = 16

// A box that opens a panel under it (the season, team and axis pickers): it closes on a
// press outside or Escape, and on a phone the panel shifts left to stay on screen.
// `trigger` is the box's content; `children(close)` the panel's. `width` fixes the box's
// width, so what it says never resizes it (a disabled box keeps its caret's room too).
// `accent`: a color for the box's edge; `shrink`: the box may narrow, its content cut short,
// where its line runs out of room (Footprint's REMOVE BEST pickers, two to a line).
// `held`: open whatever is pressed (the Leaderboard's tour showing the seasons panel).
// `bare`: no box, what it says and a chevron (the pickers in a page's header, SiteHeader);
// a disabled one is dimmed.
export default function Popover({ name, trigger, children, disabled = false, align = 'left', minWidth = 240, width, accent, shrink = false, held = false, bare = false }) {
  const [pressed, setOpen] = useState(false)
  const open = pressed || held
  const ref = useRef(null)
  const panel = useRef(null)
  const [nudge, setNudge] = useState(0)
  useLayoutEffect(() => {
    if (!open) return
    const box = ref.current.getBoundingClientRect()
    const room = document.documentElement.clientWidth - GUTTER
    const w = panel.current.offsetWidth
    setNudge(align === 'right' ? Math.max(0, w - box.right + GUTTER) : Math.min(0, room - box.left - w))
  }, [open, align])
  useEffect(() => {
    if (!open) return
    const outside = e => { if (!ref.current.contains(e.target)) setOpen(false) }
    const escape = e => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  const side = align === 'right' ? { right: -nudge } : { left: nudge }
  return (
    <span ref={ref} style={{ position: 'relative', flex: shrink ? '0 1 auto' : 'none', minWidth: shrink ? 0 : undefined }}>
      <button type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={name} disabled={disabled} onClick={() => setOpen(o => !o)}
        style={{ height: 30, width, maxWidth: shrink ? '100%' : undefined, boxSizing: 'border-box', padding: bare ? '0 7px' : '0 12px', display: 'inline-flex', alignItems: 'center', justifyContent: 'space-between', gap: bare ? 7 : 10, border: bare ? 0 : `1px solid ${accent || (open ? DIM : EDGE)}`, background: open ? '#3a3734' : 'transparent', color: INK, fontFamily: MONO, fontSize: bare ? 11 : 10, fontWeight: bare ? 600 : 700, letterSpacing: '.08em', textTransform: 'uppercase', cursor: disabled ? 'default' : 'pointer', whiteSpace: 'nowrap', opacity: bare && disabled ? 0.45 : undefined }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: bare ? 7 : 10, minWidth: 0, overflow: 'hidden' }}>{trigger}</span>
        {bare
          ? <svg aria-hidden="true" width="7" height="4" viewBox="0 0 7 4" style={{ flex: 'none', color: DIM, transform: open ? 'scaleY(-1)' : undefined, visibility: disabled ? 'hidden' : 'visible' }}><path d="M.5.5 3.5 3.5 6.5.5" fill="none" stroke="currentColor" /></svg>
          : <span aria-hidden="true" style={{ fontSize: 7, color: DIM, visibility: disabled ? 'hidden' : 'visible' }}>{open ? '▲' : '▼'}</span>}
      </button>
      {open && (
        <div ref={panel} role="dialog" aria-label={name} style={{ position: 'absolute', ...side, top: 'calc(100% + 6px)', zIndex: 20, width: 'max-content', minWidth, maxWidth: `calc(100vw - ${2 * GUTTER}px)`, display: 'flex', flexDirection: 'column', gap: 10, padding: 12, background: '#1f1d1c', border: '1px solid #837d76', boxShadow: '0 8px 24px rgba(0,0,0,.5)' }}>
          {children(() => setOpen(false))}
        </div>
      )}
    </span>
  )
}

// A panel's choices, one to a line, the one on lit (the season type's, the Leaderboard's
// games, the unit size). `options`: [value, name].
export function Choices({ options, value, pick }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', border: `1px solid ${EDGE}` }}>
      {options.map(([v, name], i) => (
        <button key={String(v)} type="button" className="lb-group" aria-pressed={v === value} onClick={() => pick(v)}
          style={{ height: 30, padding: '0 12px', textAlign: 'left', border: 0, borderTop: i ? `1px solid ${EDGE}` : 0, background: v === value ? '#3a3734' : 'transparent', color: v === value ? INK : DIM, fontFamily: MONO, fontSize: 10, fontWeight: v === value ? 700 : 400, letterSpacing: '.08em', textTransform: 'uppercase', whiteSpace: 'nowrap', cursor: 'pointer' }}>{name}</button>
      ))}
    </div>
  )
}
