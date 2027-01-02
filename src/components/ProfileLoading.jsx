import { PERCENTILES } from '../lib/format.js'
import { BioCardLoading } from './BioCard.jsx'
import PercentileSnapshot from './PercentileSnapshot.jsx'
import { ShiftLoading } from './RecentShift.jsx'
import TopBar from './TopBar.jsx'

const BLANK = Object.fromEntries(PERCENTILES.flatMap(([, , labels]) => labels.map(l => [l, { vals: [null] }])))

// A player's page while it loads: the page itself with nothing in it yet, every card and
// its rows where they'll be, his name (and portrait, if the index handed it over) already
// in his header, so the page fills in place when it comes.
export default function ProfileLoading({ slug, preview }) {
  const name = (preview && preview.name) || slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
  return (
    <main className="page-main" aria-busy="true" style={{ maxWidth: 1600, minHeight: '100vh', margin: '0 auto', padding: '0 var(--page-pad) 64px' }}>
      <TopBar profile={{ slug, name, bio: {} }} />
      <section style={{ padding: '4px 0 26px' }}>
        <div className="profile-cards-wrap">
          <div className="profile-cards with-rail">
            <div className="season-rail-cell"><div style={{ height: 30, boxSizing: 'border-box', border: '1px solid #544f4b', background: '#2c2a28' }} /></div>
            <BioCardLoading slug={slug} name={name} preview={preview} />
            <PercentileSnapshot profile={{ seasons: [{ label: '\u00a0' }], stats: BLANK }} season={0} onPickGroup={() => {}} />
            <ShiftLoading />
          </div>
        </div>
      </section>
    </main>
  )
}
