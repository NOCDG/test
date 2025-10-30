const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';


export async function generateMonth(body: {year:number; month:number; equipe_id:number}){
  const r = await fetch(`${API_URL}/gardes/generate_month`, {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify(body),
  })
  if(!r.ok) throw new Error('Génération du mois impossible')
  return r.json()
}

// Compétences
export async function listCompetences(){ const r=await fetch(`${API_URL}/competences/`); if(!r.ok) throw new Error('Erreur'); return r.json() }
export async function createCompetence(payload:{code:string;libelle:string}){ const r=await fetch(`${API_URL}/competences/`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}); if(!r.ok) throw new Error('Création compétence impossible'); return r.json() }

export async function updateCompetence(id:number, payload:{code:string;libelle:string}){
  const r = await fetch(`${API_URL}/competences/${id}`, {
    method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)
  })
  if(!r.ok) throw new Error('Modification compétence impossible')
  return r.json()
}
export async function deleteCompetence(id:number){
  const r = await fetch(`${API_URL}/competences/${id}`, { method:'DELETE' })
  if(!r.ok) throw new Error('Suppression compétence impossible')
  return r.json()
}

// Piquets
export async function listPiquets(){
  const r = await fetch(`${API_URL}/piquets/`)
  if(!r.ok) throw new Error('Chargement piquets impossible')
  return r.json()
}

export async function createPiquet(payload:{code:string;libelle:string;exigences:number[]}){ const r=await fetch(`${API_URL}/piquets/`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}); if(!r.ok) throw new Error('Création piquet impossible'); return r.json() }

export async function reorderPiquets(piquetIds: number[]) {
  const r = await fetch(`${API_URL}/piquets/reorder`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ piquet_ids: piquetIds }),
  })
  if (!r.ok) throw new Error('Réordonnancement piquets impossible')
  return r.json()  // optionnel: liste des piquets réordonnés
}


export async function addCompetenceToPiquet(piquetId: number, data: { competence_id: number }) {
  const res = await fetch(`${API_URL}/piquets/${piquetId}/exigences`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
  if (!res.ok) throw new Error("Erreur ajout exigence")
  return await res.json()
}

export async function deletePiquetCompetence(piquetId: number, competenceId: number) {
  const res = await fetch(`${API_URL}/piquets/${piquetId}/exigences/${competenceId}`, { method: "DELETE" })
  if (!res.ok) throw new Error("Erreur suppression exigence")
  return await res.json()
}

export async function deletePiquet(id: number) {
  const res = await fetch(`${API_URL}/piquets/${id}`, { method: "DELETE" })
  if (!res.ok) throw new Error("Erreur suppression piquet")
  return true
}

// Équipes
export async function listEquipes() {
  const r = await fetch(`${API_URL}/equipes/`)
  if (!r.ok) throw new Error('Erreur listEquipes')
  return r.json()
}

export async function createEquipe(payload:{code:string; libelle:string; couleur?:string}) {
  const r = await fetch(`${API_URL}/equipes/`, {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify(payload),
  })
  if (!r.ok) throw new Error('Création équipe impossible')
  return r.json()
}

export async function updateEquipe(id:number, payload:{code:string; libelle:string; couleur?:string}) {
  const r = await fetch(`${API_URL}/equipes/${id}`, {
    method:'PUT',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify(payload),
  })
  if (r.status === 409) throw new Error('Code d’équipe déjà utilisé')
  if (!r.ok) throw new Error('Mise à jour équipe impossible')
  return r.json()
}

export async function deleteEquipe(id:number) {
  const r = await fetch(`${API_URL}/equipes/${id}`, { method:'DELETE' })
  if (r.status === 409) throw new Error('Impossible de supprimer: personnels associés')
  if (!r.ok) throw new Error('Suppression équipe impossible')
  return true
}

// Personnels
export async function listPersonnels(){ const r=await fetch(`${API_URL}/personnels/`); if(!r.ok) throw new Error('Erreur chargement personnels'); return r.json() }
export async function createPersonnel(payload:{nom:string;prenom:string;grade:string;email:string;statut:string;equipe_id?:number|null}){ const r=await fetch(`${API_URL}/personnels/`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}); if(!r.ok) throw new Error('Création personnel impossible'); return r.json() }
export async function addCompetenceToPersonnel(id:number, payload:{competence_id:number;date_obtention?:string;date_expiration?:string|null}){ const r=await fetch(`${API_URL}/personnels/${id}/competences/`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}); if(!r.ok) throw new Error('Ajout compétence impossible'); return r.json() }

export async function deletePersonnel(id: number){
  const r = await fetch(`${API_URL}/personnels/${id}/`, { method: 'DELETE' })
  if(!r.ok) throw new Error('Suppression du personnel impossible')
  return r.json()
}

export async function suggestPersonnels(gardeId: number, piquetId: number) {
  const r = await fetch(`${API_URL}/gardes/${gardeId}/suggest-personnels?piquet_id=${piquetId}`)
  if (!r.ok) throw new Error('Erreur suggestions')
  return r.json()
}


// Affectations
export async function listAffectations(garde_id:number){
  const r = await fetch(`${API_URL}/affectations?garde_id=${garde_id}`)
  if(!r.ok) throw new Error('Chargement affectations impossible')
  return r.json()
}

export async function createAffectation(body:{garde_id:number; piquet_id:number; personnel_id:number}){
  const r = await fetch(`${API_URL}/affectations`, {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify(body),
  })
  if(!r.ok){
    const msg = await r.text().catch(()=> '')
    throw new Error(msg || 'Création affectation impossible')
  }
  return r.json()
}

export async function deleteAffectation(id:number){
  const r = await fetch(`${API_URL}/affectations/${id}`, {method:'DELETE'})
  if(!r.ok) throw new Error('Suppression affectation impossible')
  return r.json()
}

// Compétences des personnes

export async function listCompetencesOfPersonnel(id: number){
  const r = await fetch(`${API_URL}/personnels/${id}/competences/`)
  if(!r.ok) throw new Error('Erreur chargement compétences agent')
  return r.json() as Promise<Array<{
    id: number
    competence_id: number
    date_obtention?: string | null
    date_expiration?: string | null
    competence?: { id:number; code:string; libelle:string }
  }>>
}

export async function deletePersonnelCompetence(pcId: number){
  const r = await fetch(`${API_URL}/personnels/competences/${pcId}`, {
    method: 'DELETE'
  })
  if(!r.ok) throw new Error('Suppression compétence impossible')
  return r.json()
}

// Gardes
export async function listGardes(args: { year: number; month: number; equipe_id?: number }) {
  const { year, month, equipe_id } = args
  const qs = new URLSearchParams({ year: String(year), month: String(month) })
  if (typeof equipe_id === 'number') qs.append('equipe_id', String(equipe_id)) // <-- seulement si défini

  const r = await fetch(`${API_URL}/gardes?${qs.toString()}`)
  if (!r.ok) throw new Error('Chargement gardes impossible')
  return r.json()
}

export async function assignTeamToSlot(body: {date: string; slot: 'JOUR'|'NUIT'; equipe_id: number}){
  const r = await fetch(`${API_URL}/gardes/assign_team`, {
    method: 'PUT',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify(body),
  })
  if(!r.ok){
    const msg = await r.text().catch(()=> '')
    throw new Error(msg || 'Affectation équipe impossible')
  }
  return r.json()
}

export async function generateMonthAll(body: {year:number; month:number}){
  const r = await fetch(`${API_URL}/gardes/generate_month_all`, {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify(body),
  })
  if(!r.ok) throw new Error('Génération (toutes équipes) impossible')
  return r.json()
}

