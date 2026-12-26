import { FAMILIES, comboName, roleName } from '../lib/roleCombos.js'

// What a combo is made of: a column for every role, in the same place on every row, holding
// how many of its players play it, brighter the more there are, so a row reads as a shape
// (creators left, shooters in the middle, bigs right) and two rows compare down a column.
export default function RoleMakeup({ ids }) {
  return (
    <span className="rm" role="img" aria-label={comboName(ids)} title={comboName(ids)}>
      {FAMILIES.map(([family, roles]) => (
        <span key={family} className="rm-family">
          {roles.map(r => {
            const n = ids.filter(x => x === r).length
            return <span key={r} className="rm-cell" data-n={Math.min(n, 4)}>{n || ''}</span>
          })}
        </span>
      ))}
    </span>
  )
}

// The grid's head: each family over its roles' names, slanted to fit their columns.
export function RoleMakeupHead() {
  return (
    <span className="rm rm-head" aria-hidden="true">
      {FAMILIES.map(([family, roles]) => (
        <span key={family} className="rm-family" data-family={family}>
          {roles.map(r => <span key={r} className="rm-name" title={r}><span>{roleName(r)}</span></span>)}
        </span>
      ))}
    </span>
  )
}
