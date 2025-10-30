from datetime import date as date_type
import calendar
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select, and_, func, exists
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.api.deps import get_session
from app.db.models import (
    Garde, Holiday, Slot, Equipe,
    Piquet, PiquetCompetence,
    Personnel, PersonnelCompetence,
    Affectation,
)
from app.schemas.garde import (
    GardeRead, GenerateMonthRequest, GardeCreate,
    AssignTeamRequest, GenerateMonthAllRequest,
)

router = APIRouter(prefix="/gardes", tags=["gardes"])

def _is_weekend(d: date_type) -> bool:
    return d.weekday() >= 5

def _is_holiday(db: Session, d: date_type) -> bool:
    return db.scalar(select(Holiday).where(Holiday.date == d)) is not None


# ---------- GET /gardes (liste par année/mois (+ filtre équipe optionnel)) ----------
@router.get("", response_model=list[GardeRead])
@router.get("/", response_model=list[GardeRead])
def list_gardes(
    year: int = Query(..., ge=1970, le=2100),
    month: int = Query(..., ge=1, le=12),
    equipe_id: int | None = Query(None),
    db: Session = Depends(get_session),
):
    first = date_type(year, month, 1)
    last = date_type(year, month, calendar.monthrange(year, month)[1])
    stmt = (
        select(Garde)
        .where(Garde.date >= first, Garde.date <= last)
        .order_by(Garde.date, Garde.slot)
    )
    if equipe_id is not None:
        stmt = stmt.where(Garde.equipe_id == equipe_id)
    return db.scalars(stmt).all()


# ---------- POST /gardes/generate_month (crée les gardes du mois SANS équipe) ----------
@router.post("/generate_month", response_model=list[GardeRead])
def generate_month(payload: GenerateMonthRequest, db: Session = Depends(get_session)):
    first = date_type(payload.year, payload.month, 1)
    last = date_type(payload.year, payload.month, calendar.monthrange(payload.year, payload.month)[1])

    created: list[Garde] = []
    d = first
    while d <= last:
        is_we = _is_weekend(d)
        is_hol = _is_holiday(db, d)
        if is_we or is_hol:
            for slot in (Slot.JOUR, Slot.NUIT):
                exists_g = db.scalar(select(Garde).where(Garde.date == d, Garde.slot == slot))
                if not exists_g:
                    g = Garde(date=d, slot=slot, is_weekend=is_we, is_holiday=is_hol, equipe_id=None)
                    db.add(g); created.append(g)
        else:
            exists_g = db.scalar(select(Garde).where(Garde.date == d, Garde.slot == Slot.NUIT))
            if not exists_g:
                g = Garde(date=d, slot=Slot.NUIT, is_weekend=False, is_holiday=False, equipe_id=None)
                db.add(g); created.append(g)
        d = date_type.fromordinal(d.toordinal()+1)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(400, "Contrainte (date,slot) en base – doublon détecté.")
    for g in created:
        db.refresh(g)
    return created


# ---------- POST /gardes (ajout manuel d’une garde SANS équipe) ----------
@router.post("", response_model=GardeRead)
def create_garde(payload: GardeCreate, db: Session = Depends(get_session)):
    d = payload.date
    slot = Slot[payload.slot] if isinstance(payload.slot, str) else payload.slot
    g = Garde(
        date=d, slot=slot,
        equipe_id=None,
        is_weekend=_is_weekend(d), is_holiday=_is_holiday(db, d)
    )
    db.add(g)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(400, "Garde déjà existante pour cette date/slot.")
    db.refresh(g)
    return g


# ---------- DELETE /gardes/{id} ----------
@router.delete("/{garde_id}")
def delete_garde(garde_id: int, db: Session = Depends(get_session)):
    g = db.get(Garde, garde_id)
    if not g:
        raise HTTPException(404, "Garde introuvable")
    db.delete(g)
    db.commit()
    return {"ok": True}


# ---------- PUT /gardes/assign_team (affecter l’équipe d’un jour/slot) ----------
@router.put("/assign_team", response_model=GardeRead)
def assign_team(payload: AssignTeamRequest, db: Session = Depends(get_session)):
    if not db.get(Equipe, payload.equipe_id):
        raise HTTPException(404, "Équipe inconnue")
    slot = Slot[payload.slot] if isinstance(payload.slot, str) else payload.slot

    existing = db.scalar(select(Garde).where(Garde.date == payload.date, Garde.slot == slot))
    if existing:
        existing.equipe_id = payload.equipe_id
        db.commit(); db.refresh(existing); return existing

    g = Garde(
        date=payload.date, slot=slot, equipe_id=payload.equipe_id,
        is_weekend=_is_weekend(payload.date), is_holiday=_is_holiday(db, payload.date)
    )
    db.add(g); db.commit(); db.refresh(g)
    return g


# ---------- PUT /gardes/clear_team (retirer l’équipe d’un jour/slot) ----------
@router.put("/clear_team", response_model=GardeRead)
def clear_team(payload: AssignTeamRequest, db: Session = Depends(get_session)):
    slot = Slot[payload.slot] if isinstance(payload.slot, str) else payload.slot
    existing = db.scalar(select(Garde).where(Garde.date == payload.date, Garde.slot == slot))
    if not existing:
        raise HTTPException(404, "Garde inexistante pour cette date/slot")
    existing.equipe_id = None
    db.commit(); db.refresh(existing)
    return existing


# ---------- POST /gardes/generate_month_all (TOUTES LES DATES SANS ÉQUIPE) ----------
@router.post("/generate_month_all")
@router.post("/generate_month_all/")
def generate_month_all(payload: GenerateMonthAllRequest, db: Session = Depends(get_session)):
    """
    Crée toutes les gardes du mois SANS équipe :
    - Semaine : NUIT
    - Week-end / JF : JOUR + NUIT
    """
    year, month = payload.year, payload.month
    first = date_type(year, month, 1)
    last = date_type(year, month, calendar.monthrange(year, month)[1])

    total_created = 0
    d = first
    while d <= last:
        is_we = _is_weekend(d)
        is_hol = _is_holiday(db, d)
        slots = (Slot.JOUR, Slot.NUIT) if (is_we or is_hol) else (Slot.NUIT,)
        for slot in slots:
            exists_g = db.scalar(select(Garde).where(Garde.date == d, Garde.slot == slot))
            if not exists_g:
                g = Garde(date=d, slot=slot, is_weekend=is_we, is_holiday=is_hol, equipe_id=None)
                db.add(g); total_created += 1
        d = date_type.fromordinal(d.toordinal()+1)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(400, "Contrainte (date,slot) en base – doublon détecté.")
    return {"created": total_created, "year": year, "month": month}


# ---------- GET /gardes/{id}/suggest-personnels (équipe de la garde + compétences du piquet) ----------
class PersonnelMini(BaseModel):
    id: int
    nom: str
    prenom: str
    equipe_id: int | None = None
    class Config:
        from_attributes = True

@router.get("/{garde_id}/suggest-personnels", response_model=List[PersonnelMini])
@router.get("{garde_id}/suggest-personnels", response_model=List[PersonnelMini])
def suggest_personnels(
    garde_id: int,
    piquet_id: int = Query(..., description="ID du piquet"),
    db: Session = Depends(get_session),
):
    # 1) Garde (équipe + date)
    garde = db.get(Garde, garde_id)
    if not garde:
        raise HTTPException(status_code=404, detail="Garde introuvable")
    if garde.equipe_id is None:
        raise HTTPException(status_code=400, detail="Cette garde n'est pas rattachée à une équipe")

    # 2) Exigences du piquet
    req_ids = db.scalars(
        select(PiquetCompetence.competence_id).where(PiquetCompetence.piquet_id == piquet_id)
    ).all()

    # 3) Base: personnels de la même équipe
    base = select(Personnel).where(Personnel.equipe_id == garde.equipe_id)

    # 4) Exclure ceux déjà affectés sur cette garde
    base = base.where(
        ~exists().where(
            and_(
                Affectation.garde_id == garde_id,
                Affectation.personnel_id == Personnel.id,
            )
        )
    )

    # 5) Si exigences: ne garder que ceux qui possèdent TOUTES les compétences requises,
    #    valides à la date (expiration NULL ou >= date de garde)
    if req_ids:
        pc = PersonnelCompetence
        sub = (
            select(pc.personnel_id, func.count(func.distinct(pc.competence_id)).label("cnt"))
            .where(
                and_(
                    pc.competence_id.in_(req_ids),
                    (pc.date_expiration.is_(None)) | (pc.date_expiration >= garde.date),
                )
            )
            .group_by(pc.personnel_id)
            .subquery()
        )
        base = base.join(sub, sub.c.personnel_id == Personnel.id).where(sub.c.cnt == len(req_ids))

    base = base.order_by(Personnel.nom, Personnel.prenom)
    rows = db.scalars(base).all()
    return [PersonnelMini.model_validate(r, from_attributes=True) for r in rows]
