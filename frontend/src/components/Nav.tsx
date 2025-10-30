import React from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function Nav() {
  const { user, logout } = useAuth();

  const item = (to: string, label: string) => (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `px-3 py-2 rounded-xl ${isActive ? "bg-[#1b2544] text-white" : "bg-[#121a2f] text-[#eaf1ff]"}`
      }
      style={{ textDecoration: "none" }}
    >
      {label}
    </NavLink>
  );

  return (
    <nav
      style={{
        display: "flex",
        gap: 8,
        flexWrap: "wrap",
        marginBottom: 12,
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      {/* Liens à gauche */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {item("/", "🏠 Accueil")}
        {item("/planning", "🗓️ Planification")}
        {item("/personnels", "🧑‍🚒 Gestion du personnel")}
        {item("/equipes", "🧩 Gestion équipes")}
        {item("/competences", "🧠 Compétences")}
        {item("/piquets", "🚒 Piquets")}
        {item("/calendrier-equipe", "📅 Calendrier d'équipe")}
      </div>

      {/* Zone droite : utilisateur + logout */}
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        {user && (
          <span
            style={{
              color: "#eaf1ff",
              background: "#121a2f",
              borderRadius: 12,
              padding: "6px 10px",
              fontSize: 13,
              lineHeight: 1,
              whiteSpace: "nowrap",
            }}
            title={user.roles?.join(", ")}
          >
            {user.full_name || user.email}
          </span>
        )}
        <button
          onClick={logout}
          style={{
            background: "#b91c1c",
            color: "white",
            border: "none",
            borderRadius: 10,
            padding: "8px 12px",
            cursor: "pointer",
            fontWeight: 600,
          }}
        >
          Déconnexion
        </button>
      </div>
    </nav>
  );
}
