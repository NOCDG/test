# app/api/roles.py
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api.deps import get_session
from app.core.security import get_current_user
from app.db.models import Personnel, PersonnelRole, RoleEnum

router = APIRouter(prefix="/roles", tags=["roles"])

def _is_admin_or_officier(user) -> bool:
    rs = {ur.role for ur in user.roles}
    return RoleEnum.ADMIN in rs or RoleEnum.OFFICIER in rs

@router.get("/list-users")
@router.get("list-users")
def list_users(db: Session = Depends(get_session), user=Depends(get_current_user)):
    if not _is_admin_or_officier(user): raise HTTPException(403, "Accès réservé")
    rows = db.query(Personnel).all()
    return [
        {
            "id": p.id,
            "email": getattr(p, "email", None),  # ou p.mail
            "equipe_id": p.equipe_id,
            "roles": [r.role.value for r in p.roles] or ["AGENT"]
        }
        for p in rows
    ]

@router.post("/assign")
@router.post("assign")
def assign_role(personnel_id: int, role: RoleEnum, db: Session = Depends(get_session), user=Depends(get_current_user)):
    if not _is_admin_or_officier(user): raise HTTPException(403, "Accès réservé")
    p = db.get(Personnel, personnel_id)
    if not p: raise HTTPException(404, "Personnel introuvable")
    if role == RoleEnum.AGENT: return {"ok": True}
    if any(pr.role == role for pr in p.roles): return {"ok": True}
    db.add(PersonnelRole(personnel_id=p.id, role=role)); db.commit()
    return {"ok": True}

@router.post("/revoke")
@router.post("revoke")
def revoke_role(personnel_id: int, role: RoleEnum, db: Session = Depends(get_session), user=Depends(get_current_user)):
    if not _is_admin_or_officier(user): raise HTTPException(403, "Accès réservé")
    p = db.get(Personnel, personnel_id)
    if not p: raise HTTPException(404, "Personnel introuvable")
    if role == RoleEnum.AGENT: return {"ok": True}
    pr = next((pr for pr in p.roles if pr.role == role), None)
    if pr: db.delete(pr); db.commit()
    return {"ok": True}
