// src/pages/HomePage.tsx
import React, { useEffect, useMemo, useState } from 'react'
import { listEquipes, listPiquets, listGardes, listAffectations } from '../api'
import Nav from '../components/Nav'                 // 👈 use ton menu commun
import './home.css'
import '../pages/personnels.css'

type Equipe = { id:number; code:string; libelle:string; couleur?:string }
type Piquet = { id:number; code:string; libelle:string; position?:number }
type Garde = { id:number; date:string; slot:'JOUR'|'NUIT'; is_weekend:boolean; is_holiday:boolean; equipe_id:number|null }
type Affectation = { id:number; garde_id:number; piquet_id:number; personnel_id:number; created_at:string }
type CurrentUser = { id:number; equipe_id?:number|null; nom?:string; prenom?:string }

const SLOT_ORDER = (s:'JOUR'|'NUIT') => (s === 'JOUR' ? 0 : 1)

function getCurrentUser(): CurrentUser | null {
  try { const raw = localStorage.getItem('FG_USER'); return raw ? JSON.parse(raw) : null } catch { return null }
}

export default function HomePage(){
  const [equipes, setEquipes] = useState<Equipe[]>([])
  const [piquets, setPiquets] = useState<Piquet[]>([])
  const [gardes, setGardes]   = useState<Garde[]>([])
  const [limit, setLimit]     = useState(12)
  const [me, setMe]           = useState<CurrentUser | null>(null)

  // garde_id -> piquet_id (uniquement MON piquet)
  const [myPiquetByGarde, setMyPiquetByGarde] = useState<Record<number, number | null>>({})

  useEffect(()=>{ setMe(getCurrentUser()) },[])

  useEffect(()=>{
    (async ()=>{
      const [eqs, pqs] = await Promise.all([listEquipes(), listPiquets()])
      setEquipes(eqs); setPiquets(pqs)

      const now = new Date()
      const y  = now.getFullYear()
      const m  = now.getMonth()+1
      const next = new Date(y, m, 1)
      const y2 = next.getFullYear()
      const m2 = next.getMonth()+1

      const eid = (me?.equipe_id ?? undefined)
      const [g1, g2] = await Promise.all([
        listGardes({year:y, month:m,  equipe_id: eid}),
        listGardes({year:y2, month:m2, equipe_id: eid}),
      ])
      setGardes([...g1, ...g2])
    })()
  },[me])

  const equipeById = useMemo(()=>{
    const map = new Map<number, Equipe>()
    for(const e of equipes) map.set(e.id, e)
    return map
  },[equipes])

  const piquetById = useMemo(()=>{
    const m = new Map<number, Piquet>()
    for (const p of piquets) m.set(p.id, p)
    return m
  }, [piquets])

  const piquetsOrdered = useMemo(()=>{
    return [...piquets].sort((a,b)=>{
      const pa = (a as any).position ?? Number.MAX_SAFE_INTEGER
      const pb = (b as any).position ?? Number.MAX_SAFE_INTEGER
      if (pa !== pb) return pa - pb
      return a.code.localeCompare(b.code)
    })
  },[piquets])

  function fmtDate(iso:string){
    const d = new Date(iso + 'T00:00:00')
    return d.toLocaleDateString(undefined, { weekday:'short', day:'2-digit', month:'short' })
  }

  const myTeamGardes = useMemo(()=>{
    if (!me?.equipe_id) return gardes
    return gardes.filter(g => g.equipe_id === me.equipe_id)
  }, [gardes, me])

  const upcoming = useMemo(()=>{
    const today = new Date()
    today.setHours(0,0,0,0)
    return [...myTeamGardes]
      .filter(g => new Date(g.date + 'T00:00:00') >= today)
      .sort((a,b) => a.date.localeCompare(b.date) || (SLOT_ORDER(a.slot) - SLOT_ORDER(b.slot)))
      .slice(0, limit)
  }, [myTeamGardes, limit])

  // charge MES affectations pour les gardes visibles
  useEffect(()=>{
    (async ()=>{
      if (!me?.id || upcoming.length === 0) { setMyPiquetByGarde({}); return }
      const map: Record<number, number | null> = {}
      await Promise.all(upcoming.map(async g=>{
        try{
          const affs: Affectation[] = await listAffectations(g.id)
          const mine = affs.find(a => a.personnel_id === me.id) || null
          map[g.id] = mine ? mine.piquet_id : null
        } catch { map[g.id] = null }
      }))
      setMyPiquetByGarde(map)
    })()
  }, [upcoming, me])

  return (
    <div className="pg-container">
      <Nav /> {/* 👈 menu identique aux autres pages */}

      <h2 className="pg-title">
        📅 Mes prochaines gardes {me?.equipe_id ? `(Équipe ${equipeById.get(me.equipe_id || 0)?.code || '—'})` : ''}
      </h2>
      {!me?.equipe_id && (
        <p className="pg-subtitle">Aucune équipe associée — affichage non filtré par équipe.</p>
      )}

      <div className="home-toolbar">
        <label className="pg-label">Nombre à afficher</label>
        <select className="pg-input" value={limit} onChange={e=>setLimit(Number(e.target.value))}>
          {[8,12,16,24,32].map(n=> <option key={n} value={n}>{n}</option>)}
        </select>
      </div>

      <section className="home-grid">
        {upcoming.length === 0 && (
          <div className="pl-empty">Aucune garde future trouvée pour votre équipe.</div>
        )}

        {upcoming.map(g=>{
          const team = g.equipe_id ? equipeById.get(g.equipe_id) : null
          const myPiquetId = myPiquetByGarde[g.id] ?? null
          const myPiquet = myPiquetId ? piquetById.get(myPiquetId) : null

          return (
            <div key={g.id} className="home-card">
              <div className="home-card-head">
                <div className="home-date">
                  <span className="home-date-txt">{fmtDate(g.date)}</span>
                  <span className={`home-slot ${g.slot === 'JOUR' ? 'day' : 'night'}`}>{g.slot}</span>
                  {(g.is_holiday || g.is_weekend) && (
                    <span className="pl-chip">{g.is_holiday ? 'JF' : 'WE'}</span>
                  )}
                </div>
                <div className="home-team">
                  {team ? (
                    <span className="home-team-badge" style={{background: team.couleur || '#1f2937'}}>
                      {team.code}
                    </span>
                  ) : <span className="home-team-badge team-x">—</span>}
                </div>
              </div>

              <div className="home-card-body">
                <div className="pg-subtitle">🧷 Mon piquet</div>
                <div className="home-piquets">
                  {myPiquet ? (
                    <span className="home-pill" title={myPiquet.libelle}>{myPiquet.code}</span>
                  ) : (
                    <span className="pl-empty">— non affecté —</span>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </section>
    </div>
  )
}
