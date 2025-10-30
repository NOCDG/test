# app/api/users_me.py
from fastapi import APIRouter, Depends
from app.core.security import get_current_user

router = APIRouter(prefix="/users", tags=["users"])

@router.get("/me")
@router.get("me")
def me(user = Depends(get_current_user)):
    return {
        "id": user.id,
        "email": getattr(user, "email", None),  # ou user.mail
        "full_name": f"{getattr(user,'prenom','') or ''} {getattr(user,'nom','') or ''}".strip(),
        "equipe_id": getattr(user, "equipe_id", None),
        "roles": [ur.role.value for ur in user.roles] or ["AGENT"],
    }
