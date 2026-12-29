import { useEffect, useState } from 'react'

// The Leaderboard's, Teams' and Units' redesigned controls, behind a flag: on only while
// the address has ?nav=new. Only where there's room for them; narrower keeps today's.
const ROOM = '(min-width: 1001px)'
const flagged = () => new URLSearchParams(window.location.search).get('nav') === 'new'

export function useNewNav() {
  const [on] = useState(flagged)
  const [wide, setWide] = useState(() => window.matchMedia(ROOM).matches)
  useEffect(() => {
    const media = window.matchMedia(ROOM)
    const change = () => setWide(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])
  return on && wide
}
