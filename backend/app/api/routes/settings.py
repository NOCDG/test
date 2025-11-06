from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.api.deps import get_session
from app.schemas.settings import AppSettings, TestEmailPayload
from app.services.settings_service import get_settings, save_settings
from app.core.roles import require_roles
from app.db.models import RoleEnum
from app.core.mailer import send_html_mail, MAIL_FROM_NAME

router = APIRouter(prefix="/settings", tags=["settings"])

@router.get("", response_model=AppSettings)
def read_settings(
    db: Session = Depends(get_session),
    _user = Depends(require_roles(RoleEnum.ADMIN))
):
    return get_settings(db)

@router.put("", response_model=AppSettings)
def update_settings(
    payload: AppSettings,
    db: Session = Depends(get_session),
    _user = Depends(require_roles(RoleEnum.ADMIN))
):
    return save_settings(db, payload)

@router.post("/test-email")
def settings_test_email(
    body: TestEmailPayload,
    db: Session = Depends(get_session),
    _user = Depends(require_roles(RoleEnum.ADMIN))
):
    s = get_settings(db)
    html = f"""
    <html><body style="font-family:Arial,sans-serif">
      <h3>Test e-mail</h3>
      <p>Si vous lisez ce message, la configuration SMTP est fonctionnelle ✅</p>
      <ul>
        <li>Serveur: <b>{s.MAIL_SERVER}</b></li>
        <li>Port: <b>{s.MAIL_PORT}</b></li>
        <li>Expéditeur: <b>{s.MAIL_FROM_NAME} &lt;{s.MAIL_FROM}&gt;</b></li>
        <li>TLS: <b>{'ON' if s.MAIL_TLS else 'OFF'}</b> — SSL: <b>{'ON' if s.MAIL_SSL else 'OFF'}</b></li>
      </ul>
      <p>— {MAIL_FROM_NAME}</p>
    </body></html>
    """
    from app.core.mailer import send_html_mail
    send_html_mail(body.to, "Test e-mail – Paramètres GARDE", html)
    return {"ok": True}
