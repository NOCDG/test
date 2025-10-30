// src/api.ts
import axios, { AxiosError } from "axios";

/* =========================================================
 * Axios instance + helpers
 * =======================================================*/

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000",
  // withCredentials: false,
});

// Injecte le token à chaque requête
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Lisible pour afficher les erreurs FastAPI côté UI
export function apiErrorMessage(err: unknown): string {
  const e = err as AxiosError<any>;
  const data = e?.response?.data;
  const d = data?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return d.map((x) => x?.msg ?? JSON.stringify(x)).join(" | ");
  if (typeof data === "string") return data;
  return e.message || "Erreur réseau";
}

/* =========================================================
 * Types (light)
 * =======================================================*/

export type Role = "ADMIN" | "OFFICIER" | "OPE" | "CHEF_EQUIPE" | "ADJ_CHEF_EQUIPE" | "AGENT";

export type UserMe = {
  id: number;
  email: string;
  nom?: string;
  prenom?: string;
  full_name?: string;
  equipe_id?: number | null;
  equipe_nom?: string | null;
  roles: Role[];
  statut?: string | null; // "pro" | "volontaire" | "mixte" | ...
};

export type Personnel = {
  id: number;
  nom: string;
  prenom: string;
  email?: string | null;
  telephone?: string | null;
  statut?: string | null;
  equipe_id?: number | null;
};

export type Competence = {
  id: number;
  code?: string | null; // ex: SOG, INC2, ...
  nom: string;
  description?: string | null;
};

export type PersonnelCompetence = {
  id: number;
  personnel_id: number;
  competence_id: number;
  date_obtention?: string | null; // ISO
  date_expiration?: string | null; // ISO
};

export type Equipe = {
  id: number;
  nom: string; // A, B, C, D...
  couleur?: string | null;
};

export type Piquet = {
  id: number;
  nom: string;
  description?: string | null;
};

export type Garde = {
  id: number;
  date: string; // ISO yyyy-mm-dd
  slot: "JOUR" | "NUIT";
  is_weekend: boolean;
  is_holiday: boolean;
  equipe_id?: number | null;
};

export type Affectation = {
  id: number;
  garde_id: number;
  piquet_id: number;
  personnel_id: number;
};

export type SuggestionMini = {
  id: number;
  nom: string;
  prenom: string;
  equipe_id?: number | null;
};

/* =========================================================
 * AUTH
 * =======================================================*/

export async function login(email: string, password: string): Promise<{ access_token: string; token_type: string; roles: Role[] }> {
  const r = await api.post("/auth/login", { email, password });
  const token = r.data?.access_token as string | undefined;
  if (token) localStorage.setItem("token", token);
  return r.data;
}

export function logout() {
  localStorage.removeItem("token");
  localStorage.removeItem("me");
}

export async function getMe(): Promise<UserMe> {
  const r = await api.get("/users/me");
  localStorage.setItem("me", JSON.stringify(r.data));
  return r.data;
}

/* =========================================================
 * ROLES (affectation de rôles aux personnels)
 * (adapte si tes routes diffèrent, ex: /roles/assign)
 * =======================================================*/

export async function listAllRoles(): Promise<Role[]> {
  // soit statique, soit exposé par /roles
  // fallback: retourne la liste des rôles connus
  try {
    const r = await api.get("/roles");
    return r.data; // string[]
  } catch {
    return ["ADMIN", "OFFICIER", "OPE", "CHEF_EQUIPE", "ADJ_CHEF_EQUIPE", "AGENT"];
  }
}

export async function listPersonnelRoles(personnel_id: number): Promise<Role[]> {
  const r = await api.get(`/roles/${personnel_id}`);
  return r.data; // string[]
}

export async function assignRoleToPersonnel(personnel_id: number, role: Role) {
  // endpoint courant généralement POST /roles/assign
  const r = await api.post("/roles/assign", { personnel_id, role });
  return r.data;
}

export async function removeRoleFromPersonnel(personnel_id: number, role: Role) {
  // parfois DELETE /roles/assign?personnel_id=&role=
  const r = await api.delete("/roles/assign", { params: { personnel_id, role } });
  return r.data;
}

/* =========================================================
 * PERSONNELS
 * =======================================================*/

export async function listPersonnels(equipe_id?: number): Promise<Personnel[]> {
  const r = await api.get("/personnels", { params: equipe_id ? { equipe_id } : {} });
  return r.data;
}

export async function getPersonnel(id: number): Promise<Personnel> {
  const r = await api.get(`/personnels/${id}`);
  return r.data;
}

export async function createPersonnel(payload: Partial<Personnel>): Promise<Personnel> {
  const r = await api.post("/personnels", payload);
  return r.data;
}

export async function updatePersonnel(id: number, payload: Partial<Personnel>): Promise<Personnel> {
  const r = await api.put(`/personnels/${id}`, payload);
  return r.data;
}

export async function deletePersonnel(id: number) {
  const r = await api.delete(`/personnels/${id}`);
  return r.data;
}

export async function setPersonnelEquipe(personnel_id: number, equipe_id: number | null) {
  // selon ton back: soit PATCH /personnels/{id}/equipe, soit PUT /personnels/{id}
  const r = await api.patch(`/personnels/${personnel_id}/equipe`, { equipe_id });
  return r.data;
}

/* =========================================================
 * COMPETENCES
 * =======================================================*/

export async function listCompetences(): Promise<Competence[]> {
  const r = await api.get("/competences");
  return r.data;
}

export async function createCompetence(payload: { nom: string; description?: string; code?: string }): Promise<Competence> {
  const r = await api.post("/competences", payload);
  return r.data;
}

export async function updateCompetence(id: number, payload: Partial<Competence>): Promise<Competence> {
  const r = await api.put(`/competences/${id}`, payload);
  return r.data;
}

export async function deleteCompetence(id: number) {
  const r = await api.delete(`/competences/${id}`);
  return r.data;
}

/* ========= COMPÉTENCES DU PERSONNEL ========= */

/**
 * Ajoute une compétence à un personnel
 */
export async function addCompetenceToPersonnel(personnel_id: number, competence_id: number, date_obtention?: string, date_expiration?: string) {
  const r = await api.post(`/personnels/${personnel_id}/competences`, {
    competence_id,
    date_obtention,
    date_expiration,
  });
  return r.data;
}

/**
 * Supprime une compétence d’un personnel
 */
export async function deleteCompetenceFromPersonnel(personnel_id: number, competence_id: number) {
  const r = await api.delete(`/personnels/${personnel_id}/competences/${competence_id}`);
  return r.data;
}

/**
 * Liste les compétences d’un personnel (si ta page les affiche)
 */
export async function listCompetencesOfPersonnel(personnel_id: number) {
  const r = await api.get(`/personnels/${personnel_id}/competences`);
  return r.data;
}

// ✅ Alias pour compatibilité avec PersonnelsPage.tsx
export async function deletePersonnelCompetence(personnel_id: number, competence_id: number) {
  return deleteCompetenceFromPersonnel(personnel_id, competence_id);
}

/* =========================================================
 * EQUIPES
 * =======================================================*/

export async function listEquipes(): Promise<Equipe[]> {
  const r = await api.get("/equipes");
  return r.data;
}

export async function createEquipe(payload: { nom: string; couleur?: string | null }): Promise<Equipe> {
  const r = await api.post("/equipes", payload);
  return r.data;
}

export async function updateEquipe(id: number, payload: Partial<Equipe>): Promise<Equipe> {
  const r = await api.put(`/equipes/${id}`, payload);
  return r.data;
}

export async function deleteEquipe(id: number) {
  const r = await api.delete(`/equipes/${id}`);
  return r.data;
}

/* =========================================================
 * PIQUETS + liaisons compétences de piquet
 * =======================================================*/

export async function listPiquets(): Promise<Piquet[]> {
  const r = await api.get("/piquets");
  return r.data;
}

export async function createPiquet(payload: { nom: string; description?: string | null }): Promise<Piquet> {
  const r = await api.post("/piquets", payload);
  return r.data;
}

export async function updatePiquet(id: number, payload: Partial<Piquet>): Promise<Piquet> {
  const r = await api.put(`/piquets/${id}`, payload);
  return r.data;
}

export async function deletePiquet(id: number) {
  const r = await api.delete(`/piquets/${id}`);
  return r.data;
}

/* ========= PIQUETS / COMPÉTENCES DE PIQUET ========= */

// déjà présents (garde si tu les as)
export async function addCompetenceToPiquet(piquet_id: number, competence_id: number) {
  const r = await api.post(`/piquets/${piquet_id}/competences`, { competence_id });
  return r.data;
}
export async function removeCompetenceFromPiquet(piquet_id: number, competence_id: number) {
  const r = await api.delete(`/piquets/${piquet_id}/competences/${competence_id}`);
  return r.data;
}

// 👇 Aliases attendus par PiquetsPage.tsx
export async function addPiquetCompetence(piquet_id: number, competence_id: number) {
  return addCompetenceToPiquet(piquet_id, competence_id);
}
export async function deletePiquetCompetence(piquet_id: number, competence_id: number) {
  return removeCompetenceFromPiquet(piquet_id, competence_id);
}

// (Optionnel) lister les compétences d’un piquet si ta page en a besoin
export async function listPiquetCompetences(piquet_id: number) {
  const r = await api.get(`/piquets/${piquet_id}/competences`);
  return r.data; // [{ competence_id, ...}] selon ton backend
}

/* ========= REORDER PIQUETS ========= */

/**
 * Réordonne les piquets selon un nouvel ordre d'ID.
 * 
 * Exemple backend (si tu le codes plus tard) :
 *   @router.post("/piquets/reorder")
 *   def reorder_piquets(order: list[int]) -> ...
 */
export async function reorderPiquets(order: number[]) {
  const r = await api.post("/piquets/reorder", { order });
  return r.data;
}

/* =========================================================
 * GARDES
 * =======================================================*/

// Liste les gardes d’un mois (filtrage équipe possible)
export async function listGardes(year: number, month: number, equipe_id?: number): Promise<Garde[]> {
  const r = await api.get("/gardes", { params: { year, month, equipe_id } });
  return r.data;
}

// Crée toutes les gardes du mois (Semaine=NUIT; WE/JF=JOUR+NUIT)
export async function generateMonthAll(year: number, month: number) {
  const r = await api.post("/gardes/generate_month_all", { year, month });
  return r.data; // { created, year, month }
}

// (Variante “NUIT semaine seulement” si tu l’utilises encore)
export async function generateMonth(year: number, month: number) {
  const r = await api.post("/gardes/generate_month", { year, month });
  return r.data;
}

// Affecter / retirer une équipe à une garde (date ISO)
export async function assignTeam(dateISO: string, slot: "JOUR" | "NUIT", equipe_id: number) {
  const r = await api.put("/gardes/assign_team", { date: dateISO, slot, equipe_id });
  return r.data as Garde;
}

// ✅ Alias pour compatibilité avec EquipeCalendarPage.tsx
export async function assignTeamToSlot(dateISO: string, slot: "JOUR" | "NUIT", equipe_id: number) {
  return assignTeam(dateISO, slot, equipe_id);
}

export async function clearTeam(dateISO: string, slot: "JOUR" | "NUIT") {
  const r = await api.put("/gardes/clear_team", { date: dateISO, slot });
  return r.data as Garde;
}

/* =========================================================
 * AFFECTATIONS (poser un agent sur un piquet d’une garde)
 * =======================================================*/

export async function listAffectations(garde_id?: number) {
  const r = await api.get("/affectations", { params: garde_id ? { garde_id } : {} });
  return r.data as Affectation[];
}

export async function createAffectation(payload: { garde_id: number; piquet_id: number; personnel_id: number }) {
  const r = await api.post("/affectations", payload);
  return r.data as Affectation;
}

export async function deleteAffectation(id: number) {
  const r = await api.delete(`/affectations/${id}`);
  return r.data;
}

/* =========================================================
 * SUGGESTIONS (qui peut tenir ce piquet pour cette garde)
 * =======================================================*/

export async function suggestPersonnels(garde_id: number, piquet_id: number): Promise<SuggestionMini[]> {
  const r = await api.get(`/gardes/${garde_id}/suggest-personnels`, { params: { piquet_id } });
  return r.data;
}

/* =========================================================
 * Utils session côté front
 * =======================================================*/

export function getCachedMe(): UserMe | null {
  const raw = localStorage.getItem("me");
  return raw ? (JSON.parse(raw) as UserMe) : null;
}

export function setCachedMe(u: UserMe | null) {
  if (!u) {
    localStorage.removeItem("me");
  } else {
    localStorage.setItem("me", JSON.stringify(u));
  }
}
