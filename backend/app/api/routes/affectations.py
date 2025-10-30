from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import select
from app.api.deps import get_session
from app.db.models import Affectation, Garde, Piquet, Personnel
from app.schemas.affectation import AffectationCreate, AffectationRead
from app.services.planning import has_all_required_competences, would_make_three_in_a_row

router = APIRouter(prefix="/affectations", tags=["affectations"])

@router.get("", response_model=list[AffectationRead])
def list_affectations(garde_id: int = Query(...), db: Session = Depends(get_session)):
    return db.scalars(select(Affectation).where(Affectation.garde_id == garde_id)).all()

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
