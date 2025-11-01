import React, { useEffect, useMemo, useState } from 'react'
import {
  listEquipes, listPiquets, listGardes, generateMonth,
  listAffectations, createAffectation, deleteAffectation,
  suggestPersonnels, listPersonnels
} from '../api'
import './planning.css'

type Garde = {
  id:number; date:string; slot:'JOUR'|'NUIT'; is_weekend:boolean; is_holiday:boolean; equipe_id:number|null;
}
type Piquet = { id:number; nom:string; description?:string|null; /* compat */ code?:string; libelle?:string; is_astreinte?:boolean }
type Equipe = { id:number; nom:string; couleur?:string|null; /* compat */ code?:string; libelle?:string }
type Affectation = { id:number; garde_id:number; piquet_id:number; personnel_id:number; created_at?:string }
type Personnel = { id:number; nom:string; prenom:string; equipe_id?:number|null }

export default function PlanningPage(){
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth()+1)
  const [equipeId, setEquipeId] = useState<number | ''>('')

  const [equipes, setEquipes] = useState<Equipe[]>([])
  const [piquets, setPiquets] = useState<Piquet[]>([])
  const [gardes, setGardes] = useState<Garde[]>([])
  const [affByGarde, setAffByGarde] = useState<Record<number, Affectation[]>>({})
  const [allPersonnels, setAllPersonnels] = useState<Personnel[]>([])

  const filteredGardes = useMemo(() => {
    if (!equipeId) return gardes
    const eid = Number(equipeId)
    return gardes.filter(g => g.equipe_id === eid)
  }, [gardes, equipeId])

  const daysGrouped = useMemo(()=>{
    const by = new Map<string, Garde[]>()
    for(const g of filteredGardes){
      const key = g.date
      if(!by.has(key)) by.set(key, [])
      by.get(key)!.push(g)
    }
    return Array.from(by.entries()).sort((a,b)=> a[0].localeCompare(b[0]))
  }, [filteredGardes])

  // panneau “ajouter”
  const [panel, setPanel] = useState<{garde:Garde; piquet:Piquet} | null>(null)
  const [search, setSearch] = useState('')
  const [suggests, setSuggests] = useState<Personnel[]>([])
  const [loadingSuggests, setLoadingSuggests] = useState(false)

  // ---- LOAD BASE ----
  useEffect(()=>{
    (async ()=>{
      const [eqs, pqs, persons] = await Promise.all([listEquipes(), listPiquets(), listPersonnels()])
      setEquipes(eqs); setPiquets(pqs); setAllPersonnels(persons)
    })()
  },[])

  type Garde = {
  id:number; date:string; slot:'JOUR'|'NUIT'; is_weekend:boolean; is_holiday:boolean; equipe_id?: number | null;
  }

  async function loadMonth(){
    if(!equipeId) return
    // 🔧 API attend (year, month, equipe_id?) pas un objet
    const gs:Garde[] = await listGardes({ year, month })
    setGardes(gs)
    // charge affectations pour chaque garde
    const map: Record<number, Affectation[]> = {}
    await Promise.all(gs.map(async g=>{
      map[g.id] = await listAffectations(g.id)
    }))
    setAffByGarde(map)
  }

  useEffect(()=>{ loadMonth() },[year, month, equipeId])

  async function onGenerate(){
    if(!equipeId) return alert('Choisir une équipe')
    // 🔧 la génération ne dépend pas de l’équipe côté back
    await generateMonth(year, month)
    await loadMonth()
  }

  // ---- UTILS ----
  function formatDate(iso:string){
    const d = new Date(iso+'T00:00:00')
    return d.toLocaleDateString(undefined, { weekday:'short', day:'2-digit', month:'short' })
  }
  function persona(p:Personnel){ return `${p.nom} ${p.prenom}`.trim() }

  function affFor(gardeId:number, piquetId:number){
    const list = affByGarde[gardeId] || []
    return list.find(a=>a.piquet_id===piquetId)
  }

  async function openPanel(g:Garde, p:Piquet){
    setPanel({garde:g, piquet:p})
    setSearch('')
    setSuggests([])
    try{
      setLoadingSuggests(true)
      const res = await suggestPersonnels(g.id, p.id)
      setSuggests(res)
    } finally {
      setLoadingSuggests(false)
    }
  }

  async function add(personnel_id:number){
    if(!panel) return
    try{
      await createAffectation({ garde_id: panel.garde.id, piquet_id: panel.piquet.id, personnel_id })
      const updated = await listAffectations(panel.garde.id)
      setAffByGarde(prev => ({...prev, [panel.garde.id]: updated}))
      setPanel(null)
    }catch(e:any){
      alert(e?.message || 'Affectation impossible')
    }
  }

  async function remove(aff:Affectation){
    if(!confirm('Supprimer cette affectation ?')) return
    await deleteAffectation(aff.id)
    const updated = await listAffectations(aff.garde_id)
    setAffByGarde(prev => ({...prev, [aff.garde_id]: updated}))
  }

  const filteredManual = useMemo(()=>{
    const q = search.trim().toLowerCase()
    if(!q) return []
    return allPersonnels
      .filter(p => persona(p).toLowerCase().includes(q))
      .slice(0, 20)
  }, [search, allPersonnels])

  // helpers d’affichage: compat code/libelle vs nom/description
  const piquetCode = (p:Piquet) => p.code ?? p.nom
  const piquetLib  = (p:Piquet) => p.libelle ?? p.description ?? ''

  return (
    <div className="pl-container">
      <h2 className="pl-title">🗓️ Planification des gardes</h2>

      {/* Barre de sélection */}
      <div className="pl-toolbar">
        <select value={equipeId} onChange={e=>setEquipeId(e.target.value ? Number(e.target.value) : '')}>
          <option value="">Équipe…</option>
          {equipes.map(eq=>(
            <option key={eq.id} value={eq.id}>
              {(eq.code ?? eq.nom)} {eq.libelle ? `— ${eq.libelle}` : ''}
            </option>
          ))}
        </select>

        <select value={month} onChange={e=>setMonth(Number(e.target.value))}>
          {Array.from({length:12}, (_,i)=>i+1).map(m=>
            <option key={m} value={m}>{new Date(2000,m-1,1).toLocaleDateString(undefined,{month:'long'})}</option>
          )}
        </select>

        <select value={year} onChange={e=>setYear(Number(e.target.value))}>
          {Array.from({length:5}, (_,i)=> now.getFullYear()-1 + i).map(y=>
            <option key={y} value={y}>{y}</option>
          )}
        </select>

        <button className="pl-btn" onClick={loadMonth}>🔄 Recharger</button>
      </div>

      {/* Grille des jours */}
      <div className="pl-grid">
        {daysGrouped.length === 0 && (
          <div className="pl-empty">Aucune garde pour ce mois/équipe. Clique sur “Générer le mois”.</div>
        )}

        {daysGrouped.map(([iso, gs]) => {
          const gJour = gs.find(g => g.slot === 'JOUR') || null
          const gNuit = gs.find(g => g.slot === 'NUIT') || null
          const badge = gs[0]?.is_holiday ? 'JF' : (gs[0]?.is_weekend ? 'WE' : null)

          const renderCard = (g: Garde | null) => {
            if (!g) return null
            return (
              <div key={g.id} className="pl-day">
                <div className="pl-day-head">
                  <div className="pl-date">{formatDate(g.date)} — <b>{g.slot}</b></div>
                  {badge && <span className="pl-chip">{badge}</span>}
                </div>

                <div className={`pl-garde ${g.slot === 'JOUR' ? 'day' : 'night'}`}>
                  <div className="pl-garde-head">
                    <b>{g.slot}</b>
                  </div>

                  <div className="pl-rows">
                    {piquets.map(p => {
                      const aff = affFor(g.id, p.id)
                      const personaTxt = aff
                        ? persona(allPersonnels.find(x => x.id === aff.personnel_id) || { nom: '', prenom: '' } as any)
                        : ''
                      return (
                        <div key={p.id} className="pl-row">
                          <div className="pl-piquet">{piquetCode(p)}</div>
                          <div className="pl-assignee">
                            {aff ? (
                              <span className="pl-pill" title={piquetLib(p)}>{personaTxt}</span>
                            ) : (
                              <span className="pl-empty-small">—</span>
                            )}
                          </div>
                          <div className="pl-actions">
                            {!aff ? (
                              <button className="pl-btn-mini" onClick={() => openPanel(g, p)}>Ajouter</button>
                            ) : (
                              <button className="pl-btn-danger-mini" onClick={() => remove(aff!)}>Suppr.</button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )
          }

          return (
            <React.Fragment key={iso}>
              {renderCard(gJour)}
              {renderCard(gNuit)}
            </React.Fragment>
          )
        })}
      </div>

      {/* Panneau "Ajouter" */}
      {panel && (
        <div className="pl-panel">
          <div className="pl-panel-card">
            <div className="pl-panel-head">
              <div>
                <div className="pl-panel-title">
                  Ajouter — {piquetCode(panel.piquet)} · {formatDate(panel.garde.date)} · {panel.garde.slot}
                </div>
                <div className="pl-panel-sub">{piquetLib(panel.piquet)}</div>
              </div>
              <button className="pl-x" onClick={()=>setPanel(null)}>✖</button>
            </div>

            <div className="pl-panel-block">
              <div className="pl-subtitle">⭐ Suggestions</div>
              {loadingSuggests ? (
                <div className="pl-muted">Chargement…</div>
              ) : (suggests.length === 0 ? (
                <div className="pl-muted">Aucune suggestion</div>
              ) : (
                <div className="pl-suggests">
                  {suggests.map((s:any)=>(
                    <button key={s.id} className="pl-suggest" onClick={()=>add(s.id)}>
                      {s.nom} {s.prenom} {s.equipe_id ? <span className="pl-chip">EQ {s.equipe_id}</span> : null}
                    </button>
                  ))}
                </div>
              ))}
            </div>

            <div className="pl-panel-block">
              <div className="pl-subtitle">🔎 Recherche</div>
              <input className="pl-input" placeholder="Nom / Prénom…"
                     value={search} onChange={e=>setSearch(e.target.value)} />
              <div className="pl-results">
                {filteredManual.map(p=>(
                  <button key={p.id} className="pl-result" onClick={()=>add(p.id)}>
                    {persona(p)} {p.equipe_id ? <span className="pl-chip">EQ {p.equipe_id}</span> : null}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
