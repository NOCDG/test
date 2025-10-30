import React from "react";
import "./styles.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Nav from "./components/Nav";
import Toolbar from "./components/Toolbar";
import CalendarGrid from "./components/CalendarGrid";
import PersonChip from "./components/PersonChip";

import CompetencesPage from "./pages/CompetencesPage";
import PiquetsPage from "./pages/PiquetsPage";
import EquipesPage from "./pages/EquipesPage";
import PersonnelsPage from "./pages/PersonnelsPage";
import PlanningPage from "./pages/PlanningPage";
import EquipeCalendarPage from "./pages/EquipeCalendarPage";
import Login from "./pages/Login";

import { listPersonnels, generateMonth } from "./api";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import ProtectedRoute from "./auth/ProtectedRoute";
import Home from "./pages/home";

function CalendarView(){
  const now = new Date();
  const [month, setMonth] = React.useState(now.getMonth()+1);
  const [year, setYear] = React.useState(now.getFullYear());
  const [people, setPeople] = React.useState<any[]>([]);

  React.useEffect(() => {
    listPersonnels().then(setPeople).catch(console.error);
  }, []);

}

function AppRoutes(){
  const { user } = useAuth();
  return (
    <Routes>
      {/* Login public (si déjà logué → /) */}
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />

      {/* Toutes les pages applicatives protégées */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Home />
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

      {/* 404 → / */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App(){
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
