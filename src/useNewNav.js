import { useEffect, useState } from 'react'

// The Leaderboard's, Teams' and Units' redesigned controls, only where there's room for
// them; narrower keeps the earlier ones.
const ROOM = '(min-width: 1001px)'

export function useNewNav() {
  const [wide, setWide] = useState(() => window.matchMedia(ROOM).matches)
  useEffect(() => {
    const media = window.matchMedia(ROOM)
    const change = () => setWide(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])
  return wide
}
