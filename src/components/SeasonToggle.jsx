import { useSeasonType } from '../useSeasonType.js'
import Popover, { Choices } from './Popover.jsx'

// The season type, a picker in a page's header (SiteHeader) as its other filters are:
// REG SEASON, or PLAYOFFS in the accent (gold while they're on, index.css), opening the two.
const TYPES = [[false, 'Regular season'], [true, 'Playoffs']]
export default function SeasonToggle() {
  const { playoffs, setPlayoffs } = useSeasonType()
  return (
    <Popover bare name={`Season type: ${playoffs ? 'playoffs' : 'regular season'}`} minWidth={170}
      trigger={playoffs ? <span style={{ color: 'var(--accent)' }}>Playoffs</span> : 'Reg season'}>
      {close => <Choices options={TYPES} value={playoffs} pick={v => { setPlayoffs(v); close() }} />}
    </Popover>
  )
}
