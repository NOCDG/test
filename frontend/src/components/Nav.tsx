import React from "react";
import { NavLink } from "react-router-dom";

export default function Nav(){
  const item = (to: string, label: string) => (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `px-3 py-2 rounded-xl ${isActive ? "bg-[#1b2544]" : "bg-[#121a2f]"}`
      }
      style={{ textDecoration: "none", color: "#eaf1ff" }}
    >
      {label}
    </NavLink>
  );

  return (
    <nav style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
      {item("/", "Calendrier")}
      {item("/planning", "🗓️ Planification")}
      {item("/personnels", "🧑‍🚒 Gestion du personnel")}
      {item("/equipes", "🧩 Gestion équipes")}
      {item("/competences", "🧠 Compétences")}
      {item("/piquets", "🚒 Piquets")}
      {item("/calendrier-equipe", "📅 Calendrier d'équipe")}
    </nav>
  );
}
