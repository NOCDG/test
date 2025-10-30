# app/core/security.py
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import jwt, JWTError
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from app.api.deps import get_session
from app.db.models import Personnel

# ====== CONFIG (mets ça dans tes settings si tu veux) ======
ALGO = "HS256"
JWT_SECRET = "CHANGE_ME_SUPER_SECRET"   # ← mets une vraie clé / variable d'env
JWT_EXPIRE_MINUTES = 60 * 8

# ====== PASSWORD HASHING ======
_pwd_ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")

def hash_password(password: str) -> str:
    return _pwd_ctx.hash(password)

def verify_password(plain: str, hashed: str) -> bool:
    return _pwd_ctx.verify(plain, hashed)

# ====== JWT ======
def create_access_token(subject: str, roles: List[str]) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": subject,
        "roles": roles,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=JWT_EXPIRE_MINUTES)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=ALGO)

# ====== AUTH DEP (Bearer) ======
_http_bearer = HTTPBearer(auto_error=False)

def _decode_token(token: str) -> dict:
    try:
        # lève JWTError si invalide/expiré
        return jwt.decode(token, JWT_SECRET, algorithms=[ALGO])
    except JWTError as e:
        raise HTTPException(status_code=401, detail="Token invalide ou expiré") from e

def get_current_user(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(_http_bearer),
    db: Session = Depends(get_session),
) -> Personnel:
    """
    Dépendance FastAPI qui:
      - lit Authorization: Bearer <token>
      - décode le JWT
      - charge le Personnel via sub==email
      - renvoie l'objet Personnel (ou 401)
    """
    if creds is None or not creds.credentials:
        raise HTTPException(status_code=401, detail="Identification requise")
    payload = _decode_token(creds.credentials)
    email = payload.get("sub")
    if not email:
        raise HTTPException(status_code=401, detail="Token sans sujet")

    user = db.query(Personnel).filter_by(email=email).first()
    if not user:
        raise HTTPException(status_code=401, detail="Utilisateur inconnu")
    if getattr(user, "is_active", True) is False:
        raise HTTPException(status_code=401, detail="Compte inactif")
    return user
