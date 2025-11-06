import os, json
from typing import Optional
from sqlalchemy.orm import Session
from app.db.models import AppConfig
from app.schemas.settings import AppSettings, MailTemplates

def _env_bool(v: Optional[str], default: bool) -> bool:
    if v is None: return default
    return str(v).lower() in ("1","true","yes","on")

def _env_list(raw: Optional[str], default: list[str]) -> list[str]:
    if not raw: return default
    s = raw.strip()
    if s.startswith("["):
        try:
            arr = json.loads(s)
            if isinstance(arr, list): return [str(x) for x in arr]
        except Exception:
            pass
    # "a,b,c"
    return [x.strip() for x in s.split(",") if x.strip()]

def defaults_from_env() -> AppSettings:
    return AppSettings(
        POSTGRES_DB=os.getenv("POSTGRES_DB", "feuillegarde"),
        POSTGRES_USER=os.getenv("POSTGRES_USER", "pompier"),
        POSTGRES_PASSWORD=os.getenv("POSTGRES_PASSWORD", ""),
        POSTGRES_HOST=os.getenv("POSTGRES_HOST", "localhost"),
        POSTGRES_PORT=int(os.getenv("POSTGRES_PORT", "5432")),
        CORS_ORIGINS=_env_list(os.getenv("CORS_ORIGINS"), ["http://localhost:5173","http://127.0.0.1:5173","http://localhost:8080"]),
        BACKEND_PORT=int(os.getenv("BACKEND_PORT", "8000")),
        FRONTEND_PORT=int(os.getenv("FRONTEND_PORT", "8080")),
        VITE_API_URL=os.getenv("VITE_API_URL", "http://localhost:8000"),
        TZ=os.getenv("TZ", "Europe/Paris"),
        JWT_SECRET=os.getenv("JWT_SECRET", ""),

        MAIL_USERNAME=os.getenv("MAIL_USERNAME", ""),
        MAIL_PASSWORD=os.getenv("MAIL_PASSWORD", ""),
        MAIL_FROM=os.getenv("MAIL_FROM", os.getenv("MAIL_USERNAME","")),
        MAIL_PORT=int(os.getenv("MAIL_PORT", "587")),
        MAIL_SERVER=os.getenv("MAIL_SERVER", "smtp.gmail.com"),
        MAIL_FROM_NAME=os.getenv("MAIL_FROM_NAME", "GARDE SPV - CSP SAINT-LÔ"),
        MAIL_TLS=_env_bool(os.getenv("MAIL_TLS"), True),
        MAIL_SSL=_env_bool(os.getenv("MAIL_SSL"), False),

        mail_templates=MailTemplates(
            admin_validation_subject=os.getenv("MAIL_TPL_ADMIN_SUBJECT", "Validation feuille de garde – {{mois}} – {{equipe}}"),
            admin_validation_html=os.getenv("MAIL_TPL_ADMIN_HTML", "<p>La feuille du mois de <b>{{mois}}</b> a été validée par <b>{{validateur}}</b> pour l’équipe <b>{{equipe}}</b>.</p>"),
            user_validation_subject=os.getenv("MAIL_TPL_USER_SUBJECT", "Vos gardes – {{mois}} – {{equipe}}"),
            user_validation_html=os.getenv("MAIL_TPL_USER_HTML", "<p>Bonjour {{prenom}} {{nom}},</p><p>Votre planning du mois de <b>{{mois}}</b> est validé.</p><p>{{tableau_gardes}}</p>"),
        )
    )

def get_settings(db: Session) -> AppSettings:
    """Fusion .env (par défaut) + overrides DB (si présents)."""
    base = defaults_from_env().model_dump()
    row = db.get(AppConfig, 1)
    if row and isinstance(row.data, dict):
        merged = { **base, **row.data }
        # normaliser types
        if isinstance(merged.get("CORS_ORIGINS"), str):
            merged["CORS_ORIGINS"] = _env_list(merged["CORS_ORIGINS"], [])
        for k in ("POSTGRES_PORT","BACKEND_PORT","FRONTEND_PORT","MAIL_PORT"):
            if k in merged: merged[k] = int(merged[k])
        for k in ("MAIL_TLS","MAIL_SSL"):
            if k in merged: merged[k] = _env_bool(str(merged[k]), getattr(AppSettings(), k))
        # mail_templates
        mt = merged.get("mail_templates") or {}
        merged["mail_templates"] = MailTemplates(**mt).model_dump()
        return AppSettings(**merged)
    return AppSettings(**base)

def save_settings(db: Session, payload: AppSettings) -> AppSettings:
    """Sauve 100% du payload en DB (row id=1)."""
    row = db.get(AppConfig, 1)
    if not row:
        row = AppConfig(id=1, data=payload.model_dump())
        db.add(row)
    else:
        row.data = payload.model_dump()
    db.commit()
    return payload
