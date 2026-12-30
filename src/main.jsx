import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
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

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Gate>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <ModeSync />
        <Routes>
          <Route path="/" element={<PlayerIndex />} />
          <Route path="/player/:slug" element={<ProfilePage />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/peaks" element={<Peaks />} />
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
