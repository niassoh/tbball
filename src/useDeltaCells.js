import { useEffect, useRef } from 'react'

// On a Δ board, the cell under the pointer reads as the two values behind its change, what it
// was over what it is, in the cell's own room (index.css td[data-was]): nothing else is
// covered, moved or drawn again. `read(row, stat)`: the two as text, or null.
export function useDeltaCells(read) {
  const body = useRef(null)
  const latest = useRef(read)
  useEffect(() => { latest.current = read })
  useEffect(() => {
    const el = body.current
    let held = null
    const clear = () => {
      if (held) { delete held.dataset.was; delete held.dataset.now }
      held = null
    }
    const over = e => {
      const td = e.pointerType === 'mouse' ? e.target.closest('td[data-cell]') : null
      if (td && td === held) return
      clear()
      const values = td && latest.current(td.parentElement.dataset.id, td.dataset.cell)
      if (!values) return
      held = td
      td.dataset.was = values[0]
      td.dataset.now = values[1]
    }
    el.addEventListener('pointerover', over)
    el.addEventListener('pointerleave', clear)
    return () => {
      clear()
      el.removeEventListener('pointerover', over)
      el.removeEventListener('pointerleave', clear)
    }
  }, [])
  return body
}
