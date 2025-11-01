import React, { useEffect, useMemo, useState } from 'react'
import {
  addCompetenceToPersonnel,
  createPersonnel,
  listCompetences,
  listEquipes,
  listPersonnels,
  listCompetencesOfPersonnel,
  deletePersonnelCompetence,
  deletePersonnel,
  deletePersonnelCompetenceByLink,
} from '../api'
import './personnels.css'

// Récupère un "code" d'équipe à afficher (fallback vers nom)
function teamCodeFor(p: any, allTeams: any[]): string | undefined {
  return (
    p?.equipe?.code ||
    allTeams.find((t: any) => t.id === p?.equipe_id)?.code ||
    p?.equipe?.nom ||
    allTeams.find((t: any) => t.id === p?.equipe_id)?.nom ||
    undefined
  )
}

export default function PersonnelsPage() {
  const [items, setItems] = useState<any[]>([])
  const [equipes, setEquipes] = useState<any[]>([])
  const [competences, setCompetences] = useState<any[]>([])
  const [byPerson, setByPerson] = useState<Record<number, any[]>>({})

  const [form, setForm] = useState({
    nom: '',
    prenom: '',
    grade: '',
    email: '',
    statut: 'volontaire',
    equipe_id: '' as any,
  })

  const [search, setSearch] = useState('')

  async function load() {
    const [pers, eqs, comps] = await Promise.all([
      listPersonnels(),
      listEquipes(),
      listCompetences(),
    ])
    setItems(pers)
    setEquipes(eqs)
    setCompetences(comps)

    const map: Record<number, any[]> = {}
    await Promise.all(
      pers.map(async (p: any) => {
        try { map[p.id] = await listCompetencesOfPersonnel(p.id) }
        catch { map[p.id] = [] }
      }),
    )
    setByPerson(map)
  }

  useEffect(() => { load() }, [])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.nom || !form.prenom || !form.email) {
      alert('Champs requis manquants'); return
    }
    const payload = { ...form, equipe_id: form.equipe_id ? Number(form.equipe_id) : null }
    await createPersonnel(payload as any)
    setForm({ nom: '', prenom: '', grade: '', email: '', statut: 'volontaire', equipe_id: '' })
    await load()
  }

  async function addComp(pid: number) {
    const cid = Number((document.getElementById(`comp-${pid}`) as HTMLSelectElement).value)
    const d = (document.getElementById(`date-${pid}`) as HTMLInputElement).value || undefined
    if (!cid) { alert('Sélectionner une compétence'); return }
    // ✅ API attend (personnel_id, competence_id, date_obtention?, date_expiration?)
    await addCompetenceToPersonnel(pid, cid, d)
    const updated = await listCompetencesOfPersonnel(pid)
    setByPerson(prev => ({ ...prev, [pid]: updated }))
  }

  async function onDeletePerson(pid: number){
    if (!confirm('Supprimer ce personnel et ses liaisons de compétences ?')) return
    await deletePersonnel(pid)
    // Update immédiat du state (optimistic)
    setItems(prev => prev.filter(p => p.id !== pid))
    setByPerson(prev => {
      const c = {...prev}
      delete c[pid]
      return c
    })
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return items
    return items.filter((p: any) =>
      `${p.nom} ${p.prenom} ${p.email} ${p.grade}`.toLowerCase().includes(q),
    )
  }, [items, search])

  // Helpers affichage compétences (compat libellés/nom)
  const compCode = (pc: any) =>
    pc?.competence?.code ?? pc?.competence?.nom ?? `#${pc?.competence_id}`
  const compLabel = (pc: any) =>
    pc?.competence?.libelle ?? pc?.competence?.nom ?? ''

  return (
    <div className="pg-container">
      <h2 className="pg-title">🧑‍🚒 Gestion des personnels</h2>
      <p className="pg-subtitle">Crée, recherche et enrichis les fiches agents.</p>

      {/* FORMULAIRE */}
      <section className="pg-card">
        <div className="pg-section-header">➕ Créer un personnel</div>

        <form onSubmit={onSubmit} className="pg-grid6">
          <div className="pg-field">
            <label className="pg-label">👤 Nom</label>
            <input className="pg-input" placeholder="Nom"
              value={form.nom} onChange={e => setForm({ ...form, nom: e.target.value })} />
          </div>

          <div className="pg-field">
            <label className="pg-label">🪪 Prénom</label>
            <input className="pg-input" placeholder="Prénom"
              value={form.prenom} onChange={e => setForm({ ...form, prenom: e.target.value })} />
          </div>

          <div className="pg-field">
            <label className="pg-label">🎖️ Grade</label>
            <input className="pg-input" placeholder="Grade"
              value={form.grade} onChange={e => setForm({ ...form, grade: e.target.value })} />
          </div>

          <div className="pg-field">
            <label className="pg-label">✉️ Email</label>
            <input className="pg-input" placeholder="email@exemple.fr"
              value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
          </div>

          <div className="pg-field">
            <label className="pg-label">🏷️ Statut</label>
            <select className="pg-input" value={form.statut}
              onChange={e => setForm({ ...form, statut: e.target.value })}>
              <option value="volontaire">Volontaire</option>
              <option value="pro">Professionnel</option>
            </select>
          </div>

          <div className="pg-field">
            <label className="pg-label">🧩 Équipe (optionnel)</label>
            <select className="pg-input" value={form.equipe_id}
              onChange={e => setForm({ ...form, equipe_id: e.target.value })}>
              <option value="">—</option>
              {equipes.map((eq: any) => (
                <option key={eq.id} value={eq.id}>
                  {/* compat: affiche code si existant, sinon nom */}
                  {(eq.code ?? eq.nom) as string}
                </option>
              ))}
            </select>
          </div>

          <div className="pg-actions-right">
            <button className="pg-btn-primary" type="submit">Créer le personnel</button>
          </div>
        </form>
      </section>

      {/* RECHERCHE */}
      <section className="pg-card pg-mt-12">
        <div className="pg-section-header">🔎 Rechercher une personne</div>
        <input
          className="pg-input"
          placeholder="Nom, prénom, email, grade…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </section>

      {/* LISTE */}
      <section className="pg-list">
        {filtered.map((p: any) => {
          const pcs = byPerson[p.id] || []
          const teamCode = teamCodeFor(p, equipes)
          return (
            <div key={p.id} className="pg-person-card">
              <div className="pg-person-head">
                <div className="pg-person-head-left">
                  <div className="pg-avatar">{p.prenom?.[0] || '?'}{p.nom?.[0] || ''}</div>
                  <div>
                    <div className="pg-person-name">{p.nom} {p.prenom}</div>
                    <div className="pg-person-meta">
                      🎖️ {p.grade || '—'}
                      {teamCode ? (
                        <span className={`pg-team-badge team-${String(teamCode).toLowerCase()}`}>🧩 {String(teamCode).toUpperCase()}</span>
                      ) : null}
                      {' '}• 🏷️ {p.statut}
                    </div>
                  </div>
                </div>

                {/* actions droite */}
                <div className="pg-person-head-actions">
                  <button className="pg-btn-danger" onClick={()=>onDeletePerson(p.id)} title="Supprimer ce personnel">
                    🗑️ Supprimer
                  </button>
                </div>
              </div>

              {/* COMPÉTENCES */}
              <div className="pg-block">
                <div className="pg-subtitle">🧠 Compétences</div>
                <div className="pg-pills">
                  {pcs.length === 0 ? (
                    <span className="pg-empty">Aucune compétence</span>
                  ) : pcs.map((pc: any) => (
                    <span key={pc.id ?? `${pc.personnel_id}-${pc.competence_id}`} className="pg-pill" title={compLabel(pc)}>
                      <span>{compCode(pc)}</span>
                      {pc.date_obtention ? <span> · {pc.date_obtention}</span> : null}
                      {pc.date_expiration ? <span> → {pc.date_expiration}</span> : null}
                      <button
                        onClick={async () => {
                          if (!confirm('Supprimer cette compétence ?')) return;
                          // si la liaison a un id, on supprime par id, sinon on fallback sur (personnel, competence)
                          if (pc.id) {
                            await deletePersonnelCompetenceByLink(pc.id);
                          } else {
                            await deletePersonnelCompetence(p.id, pc.competence_id);
                          }
                          const updated = await listCompetencesOfPersonnel(p.id);
                          setByPerson(prev => ({ ...prev, [p.id]: updated }));
                        }}
                        className="pg-icon-btn"
                        title="Retirer"
                      >🗑️</button>
                    </span>
                  ))}
                </div>
              </div>

              {/* AJOUT COMPÉTENCE */}
              <div className="pg-block">
                <div className="pg-subtitle">➕ Ajouter une compétence</div>
                <div className="pg-inline">
                  <select id={`comp-${p.id}`} className="pg-input">
                    <option value="">Sélectionner…</option>
                    {competences.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {/* compat: code/libelle vs nom */}
                        {(c.code ?? c.nom) as string}
                        {c.libelle || c.description ? ` — ${c.libelle ?? c.description}` : ''}
                      </option>
                    ))}
                  </select>
                  <input id={`date-${p.id}`} type="date" className="pg-input" />
                  <button className="pg-btn-secondary" onClick={() => addComp(p.id)}>Ajouter</button>
                </div>
              </div>
            </div>
          )
        })}
      </section>
    </div>
  )
}
