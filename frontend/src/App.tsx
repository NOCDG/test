import React, { useEffect, useState } from 'react'
import './styles.css'
import Nav from './components/Nav'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import CompetencesPage from './pages/CompetencesPage'
import PiquetsPage from './pages/PiquetsPage'
import EquipesPage from './pages/EquipesPage'
import PersonnelsPage from './pages/PersonnelsPage'
import Toolbar from './components/Toolbar'
import CalendarGrid from './components/CalendarGrid'
import PersonChip from './components/PersonChip'
import PlanningPage from './pages/PlanningPage'
import { listPersonnels, generateMonth } from './api'
import EquipeCalendarPage from './pages/EquipeCalendarPage'
import Login from './pages/Login'
import ProtectedRoute from './auth/ProtectedRoute'
import { AuthProvider } from './auth/AuthContext'
import Home from './pages/Home'            // ⬅️ nouvelle page d’accueil

function CalendarView() {
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())
  const [people, setPeople] = useState<any[]>([])

  useEffect(() => {
    listPersonnels().then(setPeople).catch(console.error)
  }, [])

  return (
    <>
      <Toolbar
        month={month}
        year={year}
        onPrev={() => {
          const d = new Date(year, month - 2, 1)
          setYear(d.getFullYear())
          setMonth(d.getMonth() + 1)
        }}
        onNext={() => {
          const d = new Date(year, month, 1)
          setYear(d.getFullYear())
          setMonth(d.getMonth() + 1)
        }}
        onGenerate={() => generateMonth(year, month).then(() => window.location.reload())}
      />
      <div className="layout">
        <aside className="sidebar">
          <h3>Personnel</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {people.map((p) => (
              <PersonChip key={p.id} id={`person-${p.id}`} label={`${p.nom} ${p.prenom}`} />
            ))}
          </div>
        </aside>
        <main>
          <CalendarGrid year={year} month={month} />
        </main>
      </div>
    </>
  )
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* Accueil = Mes prochaines gardes */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <div className="app">
              <Nav />
              <Home />
            </div>
          </ProtectedRoute>
        }
      />

      {/* Ancienne vue calendrier globale (si tu veux la garder) */}
      <Route
        path="/calendrier"
        element={
          <ProtectedRoute>
            <div className="app">
              <Nav />
              <CalendarView />
            </div>
          </ProtectedRoute>
        }
      />

      <Route
        path="/personnels"
        element={
          <ProtectedRoute>
            <div className="app">
              <Nav />
              <PersonnelsPage />
            </div>
          </ProtectedRoute>
        }
      />
      <Route
        path="/equipes"
        element={
          <ProtectedRoute>
            <div className="app">
              <Nav />
              <EquipesPage />
            </div>
          </ProtectedRoute>
        }
      />
      <Route
        path="/competences"
        element={
          <ProtectedRoute>
            <div className="app">
              <Nav />
              <CompetencesPage />
            </div>
          </ProtectedRoute>
        }
      />
      <Route
        path="/piquets"
        element={
          <ProtectedRoute>
            <div className="app">
              <Nav />
              <PiquetsPage />
            </div>
          </ProtectedRoute>
        }
      />
      <Route
        path="/planning"
        element={
          <ProtectedRoute>
            <div className="app">
              <Nav />
              <PlanningPage />
            </div>
          </ProtectedRoute>
        }
      />
      <Route
        path="/calendrier-equipe"
        element={
          <ProtectedRoute>
            <div className="app">
              <Nav />
              <EquipeCalendarPage />
            </div>
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
