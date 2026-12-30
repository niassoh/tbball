import { MONO } from '../lib/format.js'
import Popover from './Popover.jsx'

const INK = '#ece8e3'
const DIM = '#a09a93'
const EDGE = '#544f4b'

// Which games a board reads, in the redesigned controls (useNewNav): one of `options`
// ([id, name]), `games` the one on; `short`: shorter names for the line itself, by id.
// `label`: what it picks, where that isn't games (PEAKS' decade).
export default function Games({ options, games, set, short = {}, label = 'Games' }) {
  const name = options.find(([id]) => id === games)[1]
  return (
    <Popover name={`${label}: ${name}`} minWidth={150} trigger={short[games] || name}>
      {close => (
        <div style={{ display: 'flex', flexDirection: 'column', border: `1px solid ${EDGE}` }}>
          {options.map(([id, text], i) => (
            <button key={id} type="button" className="lb-group" aria-pressed={id === games} onClick={() => { set(id); close() }}
              style={{ height: 30, padding: '0 12px', textAlign: 'left', border: 0, borderTop: i ? `1px solid ${EDGE}` : 0, background: id === games ? '#3a3734' : 'transparent', color: id === games ? INK : DIM, fontFamily: MONO, fontSize: 9.5, fontWeight: id === games ? 700 : 400, letterSpacing: '.06em', textTransform: 'uppercase', whiteSpace: 'nowrap', cursor: 'pointer' }}>{text}</button>
          ))}
        </div>
      )}
    </Popover>
  )
}
