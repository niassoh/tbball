import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Routes, Route, useLocation } from 'react-router-dom'
import './index.css'
import Careers from './Careers.jsx'
import Leaderboard from './Leaderboard.jsx'
import TeamBoard from './TeamBoard.jsx'
import Glossary, { Lift } from './Glossary.jsx'
import Peaks from './Peaks.jsx'
import PlayerIndex from './PlayerIndex.jsx'
import ProfilePage from './ProfilePage.jsx'
import Gate from './components/Gate.jsx'
import { ModeSync } from './useSeasonType.js'

// The page's first address, in links already sent.
const ToHistorical = () => <Navigate to={{ pathname: '/historical', search: useLocation().search }} replace />

// Whether the keyboard is moving the focus, for its outline (index.css): the browser draws one
// on a clicked button too, at the next key of any kind (Cmd, Shift).
const root = document.documentElement
window.addEventListener('keydown', e => { if (/^(Tab|Arrow)/.test(e.key)) root.dataset.keys = '' }, true)
window.addEventListener('pointerdown', () => { delete root.dataset.keys }, true)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Gate>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <ModeSync />
        <Routes>
          <Route path="/" element={<PlayerIndex />} />
          <Route path="/player/:slug" element={<ProfilePage />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/historical" element={<Peaks />} />
          <Route path="/peaks" element={<ToHistorical />} />
          <Route path="/careers" element={<Careers />} />
          <Route path="/teams" element={<TeamBoard />} />
          <Route path="/units" element={<TeamBoard />} />
          <Route path="/lift" element={<Lift />} />
          <Route path="/glossary" element={<Glossary />} />
        </Routes>
      </BrowserRouter>
    </Gate>
  </StrictMode>
)
