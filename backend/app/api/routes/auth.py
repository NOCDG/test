# app/api/auth.py
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr 
from app.api.deps import get_session
from app.core.security import verify_password, create_access_token, hash_password
from app.db.models import Personnel, PersonnelRole, RoleEnum

router = APIRouter(prefix="/auth", tags=["auth"])

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_session)):
    user = db.query(Personnel).filter_by(email=payload.email).first()
    if not user or not user.hashed_password:
        raise HTTPException(status_code=401, detail="Identifiants invalides")

    if not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Mot de passe incorrect")

    roles = [r.role.value for r in user.roles] or ["AGENT"]
    token = create_access_token(payload.email, roles)
    return {
        "access_token": token,
        "token_type": "bearer",
        "roles": roles
    }
@router.post("/register")
@router.post("register")
def register(email: str, password: str, db: Session = Depends(get_session)):
    if db.query(Personnel).filter_by(email=email).first():
        raise HTTPException(409, "Email déjà utilisé")
    u = db.query(Personnel).filter_by(email=email).first()
    # Si tu crées un nouveau personnel minimal :
    if not u:
        u = Personnel(email=email, hashed_password=hash_password(password), is_active=True)
        db.add(u); db.commit(); db.refresh(u)
    else:
        u.hashed_password = hash_password(password)
        u.is_active = True
        db.commit()
    return {"id": u.id, "email": email}
