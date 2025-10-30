# app/core/security.py
from datetime import datetime, timedelta, timezone
from jose import jwt, JWTError
from passlib.context import CryptContext
from fastapi import HTTPException, Request, Depends
from sqlalchemy.orm import Session
from app.api.deps import get_session
from app.db.models import Personnel
from app.core.config import settings

pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")

def hash_password(p: str) -> str: return pwd.hash(p)
def verify_password(p: str, hp: str) -> bool: return pwd.verify(p, hp)

def create_access_token(sub: str, roles: list[str]):
    exp = datetime.now(timezone.utc) + timedelta(minutes=settings.JWT_ACCESS_TTL_MIN)
    return jwt.encode({"sub": sub, "roles": roles, "exp": exp}, settings.JWT_SECRET, algorithm=settings.JWT_ALG)

def decode_token(t: str) -> dict:
    try: return jwt.decode(t, settings.JWT_SECRET, algorithms=[settings.JWT_ALG])
    except JWTError: raise HTTPException(401, "Token invalide ou expiré")

def get_current_user(request: Request, db: Session = Depends(get_session)):
    auth = request.headers.get("Authorization")
    if not auth or not auth.startswith("Bearer "):
        raise HTTPException(401, "Token manquant")
    token = auth.split(" ", 1)[1]
    payload = decode_token(token)
    email = payload.get("sub")
    # Choisis le champ d’auth : "email" OU "mail" selon ton modèle
    user = db.query(Personnel).filter(Personnel.email == email).first()  # ou Personnel.mail == email
    if not user or not user.is_active:
        raise HTTPException(401, "Utilisateur inactif/introuvable")
    return user
