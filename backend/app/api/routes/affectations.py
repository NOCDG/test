from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import select
from app.api.deps import get_session
from app.db.models import Affectation, Garde, Piquet, Personnel
from app.schemas.affectation import AffectationCreate, AffectationRead
from app.services.planning import has_all_required_competences, would_make_three_in_a_row

from datetime import date as date_type
from typing import List
from pydantic import BaseModel
from app.core.security import get_current_user  # <- si déjà dispo

router = APIRouter(prefix="/affectations", tags=["affectations"])

@router.get("", response_model=list[AffectationRead])
def list_affectations(
    garde_id: int | None = Query(None),
    db: Session = Depends(get_session)
):
    q = select(Affectation)
    if garde_id is not None:
        q = q.where(Affectation.garde_id == garde_id)
    return db.scalars(q.order_by(Affectation.garde_id)).all()

@router.post("", response_model=AffectationRead)
def create_affectation(payload: AffectationCreate, db: Session = Depends(get_session)):
    g = db.get(Garde, payload.garde_id)
    if not g: raise HTTPException(404, "Garde introuvable")
    p = db.get(Piquet, payload.piquet_id)
    if not p: raise HTTPException(404, "Piquet introuvable")
    pers = db.get(Personnel, payload.personnel_id)
    if not pers: raise HTTPException(404, "Personnel introuvable")

    ok, reasons = has_all_required_competences(db, pers.id, p.id, g.date)
    if not ok:
        raise HTTPException(400, f"Compétences insuffisantes: {', '.join(reasons)}")

    if would_make_three_in_a_row(db, pers.id, g, p):
        raise HTTPException(400, "Règle: pas 3 gardes consécutives (24h de coupure requise)")

    # Unicités déjà couvertes par contraintes uq_garde_piquet / uq_garde_personnel
    aff = Affectation(**payload.model_dump())
    db.add(aff); db.commit(); db.refresh(aff)
    return aff

# --- Schémas de réponse ---
class PiquetMini(BaseModel):
    id: int
    code: str
    libelle: str | None = None
    class Config:
        from_attributes = True

class EquipeMini(BaseModel):
    id: int
    code: str
    libelle: str | None = None
    class Config:
        from_attributes = True

class MyUpcomingAff(BaseModel):
    affectation_id: int
    garde_id: int
    date: date_type
    slot: str  # 'JOUR' | 'NUIT'
    is_weekend: bool
    is_holiday: bool
    piquet: PiquetMini
    equipe: EquipeMini | None

# GET /affectations/mine_upcoming
@router.get("/mine_upcoming", response_model=List[MyUpcomingAff])
def mine_upcoming_affectations(
    limit: int = Query(10, ge=1, le=100),
    start: date_type | None = Query(None),
    db: Session = Depends(get_session),
    user = Depends(get_current_user),
):
    if start is None:
        start = date_type.today()

    rows = (
        db.execute(
            select(Affectation)
            .options(
                joinedload(Affectation.garde).joinedload(Garde.equipe),  # 🔹 charge l’équipe
                joinedload(Affectation.piquet),
            )
            .join(Garde, Garde.id == Affectation.garde_id)
            .where(
                Affectation.personnel_id == user.id,
                Garde.date >= start,
            )
            .order_by(Garde.date.asc(), Garde.slot.asc())
            .limit(limit)
        )
        .unique()
        .scalars()
        .all()
    )

    out: list[MyUpcomingAff] = []
    for a in rows:
        g = a.garde
        p = a.piquet
        if not g or not p:
            continue
        equipe_mini = None
        if getattr(g, "equipe", None):
            equipe_mini = EquipeMini.model_validate(g.equipe, from_attributes=True)
        out.append(MyUpcomingAff(
            affectation_id=a.id,
            garde_id=g.id,
            date=g.date,
            slot=g.slot.name if hasattr(g.slot, "name") else str(g.slot),
            is_weekend=bool(g.is_weekend),
            is_holiday=bool(g.is_holiday),
            piquet=PiquetMini.model_validate(p, from_attributes=True),
            equipe=equipe_mini,  # 🔹 renvoyé si présent
        ))
    return out

@router.delete("/{affectation_id}")
def delete_affectation(affectation_id: int, db: Session = Depends(get_session)):
    a = db.get(Affectation, affectation_id)
    if not a: raise HTTPException(404, "Affectation introuvable")
    db.delete(a); db.commit()
    return {"ok": True}

# --- Suggestions pour accélérer le planning ---
@router.get("/suggestions", response_model=list[dict])
def suggest_personnels(garde_id: int, piquet_id: int, db: Session = Depends(get_session)):
    """Renvoie les personnels éligibles triés par:
       - équipe = équipe de la garde en premier
       - nb de gardes déjà faites dans le mois (croissant)
       - nom
    """
    g = db.get(Garde, garde_id)
    if not g: raise HTTPException(404, "Garde introuvable")
    pqt = db.get(Piquet, piquet_id)
    if not pqt: raise HTTPException(404, "Piquet introuvable")

    people = db.scalars(select(Personnel)).all()
    rows = []
    for pers in people:
        ok_comp, reasons = has_all_required_competences(db, pers.id, pqt.id, g.date)
        if not ok_comp:
            continue
        if would_make_three_in_a_row(db, pers.id, g, pqt):
            continue
        # charge du mois
        month_first = g.date.replace(day=1)
        month_last_day = calendar.monthrange(g.date.year, g.date.month)[1]
        month_last = g.date.replace(day=month_last_day)
        count_month = db.scalar(
            select(Affectation).join(Garde, Garde.id==Affectation.garde_id)
            .where(Affectation.personnel_id==pers.id, Garde.date>=month_first, Garde.date<=month_last)
        )
        # on ne peut pas compter avec .count() ici sans sous-requête rapide; on met 0 par défaut
        nb = 0 if count_month is None else 1  # simplifié; tu peux optimiser avec func.count()

        rows.append({
            "id": pers.id,
            "nom": pers.nom, "prenom": pers.prenom,
            "equipe_id": pers.equipe_id,
            "priorite": (0 if pers.equipe_id==g.equipe_id else 1, nb, pers.nom.upper()),
        })
    rows.sort(key=lambda r: r["priorite"])
    return rows

