import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { searchOf } from './lib/view.js'

// Keeps a board's view (lib/view.js) in its URL once it's `ready`, in the same history entry,
// so Back leaves the board rather than undoing each pick.
export function useViewUrl(view, ready) {
  const { search } = useLocation()
  const navigate = useNavigate()
  const key = JSON.stringify(view)
  useEffect(() => {
    // The window's own: a switch of mode made with a pick is in it before the router renders it.
    const now = window.location.search
    const next = searchOf(now, JSON.parse(key))
    if (ready && next !== now) navigate({ search: next }, { replace: true })
  }, [key, ready, search, navigate])
}
