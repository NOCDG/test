from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select
from app.api.deps import get_session
from app.db.models import Personnel, PersonnelCompetence, Statut
from app.schemas.personnel import (
    PersonnelCreate, PersonnelRead, PersonnelCompetenceCreate, PersonnelCompetenceRead, PersonnelCompetenceDetail
)

router = APIRouter(prefix="/personnels", tags=["personnels"])

# --- CREATE ---
@router.post("", response_model=PersonnelRead)    # sans slash
@router.post("/", response_model=PersonnelRead)   # avec slash
def create_personnel(payload: PersonnelCreate, db: Session = Depends(get_session)):
    if db.scalar(select(Personnel).where(Personnel.email == payload.email)):
        raise HTTPException(status_code=400, detail="Email déjà utilisé")

    statut_in = (payload.statut or "").strip().lower()
    if statut_in not in ("pro", "volontaire"):
        raise HTTPException(status_code=400, detail="Statut doit être 'pro' ou 'volontaire'")
    statut_enum = Statut.PRO if statut_in == "pro" else Statut.VOLONTAIRE

    p = Personnel(
        nom=payload.nom, prenom=payload.prenom, grade=payload.grade,
        email=payload.email, statut=statut_enum, equipe_id=payload.equipe_id
    )
    db.add(p); db.commit(); db.refresh(p)
    return p

# --- LIST ---
@router.get("", response_model=list[PersonnelRead])   # sans slash
@router.get("/", response_model=list[PersonnelRead])  # avec slash
def list_personnels(db: Session = Depends(get_session)):
    return db.scalars(select(Personnel).order_by(Personnel.nom, Personnel.prenom)).all()

@router.post("/{personnel_id}/competences", response_model=PersonnelCompetenceRead)
@router.post("/{personnel_id}/competences/", response_model=PersonnelCompetenceRead)
def add_competence_to_personnel(
    personnel_id: int,
    payload: PersonnelCompetenceCreate,
    db: Session = Depends(get_session)
):
    """Ajoute une compétence à un personnel."""
    personnel = db.get(Personnel, personnel_id)
    if not personnel:
        raise HTTPException(status_code=404, detail="Personnel introuvable")

    # Création de la relation
    competence = PersonnelCompetence(
        personnel_id=personnel_id,
        competence_id=payload.competence_id,
        date_obtention=payload.date_obtention,
        date_expiration=payload.date_expiration
    )
    db.add(competence)
    db.commit()
    db.refresh(competence)
    return competence

@router.get("/{personnel_id}/competences", response_model=list[PersonnelCompetenceDetail])
@router.get("/{personnel_id}/competences/", response_model=list[PersonnelCompetenceDetail])
def list_competences_of_personnel(personnel_id: int, db: Session = Depends(get_session)):
    p = db.get(Personnel, personnel_id)
    if not p:
        raise HTTPException(404, "Personnel introuvable")
    # récupère les liaisons (avec relationship .competence déjà chargée à l’accès)
    pcs = db.scalars(
        select(PersonnelCompetence).where(PersonnelCompetence.personnel_id == personnel_id)
    ).all()
    return pcs

@router.delete("/competences/{pc_id}")
@router.delete("/competences/{pc_id}/")
def delete_personnel_competence(pc_id: int, db: Session = Depends(get_session)):
    pc = db.get(PersonnelCompetence, pc_id)
    if not pc:
        raise HTTPException(status_code=404, detail="Lien compétence introuvable")
    db.delete(pc)
    db.commit()
    return {"ok": True}

@router.delete("/{personnel_id}")
@router.delete("/{personnel_id}/")
def delete_personnel(personnel_id: int, db: Session = Depends(get_session)):
    p = db.get(Personnel, personnel_id)
    if not p:
        raise HTTPException(404, "Personnel introuvable")
    db.delete(p)
    db.commit()
    return {"ok": True}