import { useEffect, useState } from 'react'
import { fetchRoles } from './api.js'
import { roleView } from './lib/roleCombos.js'
import { statsOf } from './lib/unitsView.js'

// Each team's units view by role (lib/roleCombos.js roleView) over one season, from its
// player units (`views`, useLeagueUnits); empty till every file is in, and with no season.
const NONE = new Map()
export function useRoleViews(season, views) {
  const [got, setGot] = useState({ season: null, docs: null })
  const teams = [...views.keys()].join()
  useEffect(() => {
    if (!season || !teams) return
    let live = true
    Promise.all(teams.split(',').map(t => fetchRoles(season, t).then(d => [t, d], () => [t, null]))).then(list => live && setGot({ season, teams, docs: new Map(list) }))
    return () => { live = false }
  }, [season, teams])
  const [made, setMade] = useState({ from: null, views: NONE })
  if (season && got.season === season && got.teams === teams && made.from !== got) {
    const out = [...views].filter(([t]) => got.docs.get(t)).map(([t, v]) => {
      const r = roleView(v, got.docs.get(t))
      return [t, { ...r, teamStats: statsOf(v.total, v.fields) }]
    })
    setMade({ from: got, views: new Map(out) })
  }
  const ready = season && made.from && made.from.season === season && made.from.teams === teams
  return { views: ready ? made.views : NONE, loading: !!season && !ready }
}
