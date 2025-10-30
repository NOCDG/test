from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import date

class PersonnelBase(BaseModel):
    nom: str
    prenom: str
    grade: str
    email: EmailStr
    statut: str  # "pro" | "volontaire"
    equipe_id: Optional[int] = None

class PersonnelCreate(PersonnelBase):
    pass

class PersonnelRead(PersonnelBase):
    id: int
    class Config:
        from_attributes = True

class PersonnelCompetenceCreate(BaseModel):
    competence_id: int
    date_obtention: Optional[date] = None
    date_expiration: Optional[date] = None

class PersonnelCompetenceRead(PersonnelCompetenceCreate):
    id: int
    class Config:
        from_attributes = True

from app.schemas.competence import CompetenceRead

class PersonnelCompetenceDetail(PersonnelCompetenceRead):
    competence: CompetenceRead | None = None  # pour renvoyer code/libellé
