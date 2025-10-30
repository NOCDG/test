import api from "./axios";

export async function getMe() {
  const r = await api.get("/users/me");
  return r.data; // { id, email, full_name, equipe_id, roles, ... }
}

export async function listPersonnels(equipe_id?: number) {
  const r = await api.get("/personnels", { params: { equipe_id } }); // <-- adapte si autre route
  return r.data;
}

export async function generateMonth(year: number, month: number) {
  const r = await api.post("/gardes/generate_month_all", { year, month });
  return r.data;
}

export async function listGardes(year: number, month: number, equipe_id?: number) {
  const r = await api.get("/gardes", { params: { year, month, equipe_id } });
  return r.data;
}
