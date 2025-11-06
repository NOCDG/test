# app/core/mailer.py
import os
import smtplib
from email.mime.text import MIMEText
from email.utils import formataddr
from dotenv import load_dotenv

# Charger le .env
load_dotenv()

MAIL_USERNAME = os.getenv("MAIL_USERNAME")
MAIL_PASSWORD = os.getenv("MAIL_PASSWORD")
MAIL_FROM = os.getenv("MAIL_FROM", MAIL_USERNAME)
MAIL_FROM_NAME = os.getenv("MAIL_FROM_NAME", "Feuille de Garde")
MAIL_PORT = int(os.getenv("MAIL_PORT", 587))
MAIL_SERVER = os.getenv("MAIL_SERVER", "smtp.gmail.com")
MAIL_TLS = os.getenv("MAIL_TLS", "True").lower() == "true"
MAIL_SSL = os.getenv("MAIL_SSL", "False").lower() == "true"


def send_mail(to_email: str, subject: str, html_body: str, plain_text: str = None):
    """
    Envoie un mail HTML avec fallback texte.
    """
    msg = MIMEText(html_body, "html", "utf-8")
    msg["Subject"] = subject
    msg["From"] = formataddr((MAIL_FROM_NAME, MAIL_FROM))
    msg["To"] = to_email

    try:
        if MAIL_SSL:
            with smtplib.SMTP_SSL(MAIL_SERVER, MAIL_PORT) as server:
                server.login(MAIL_USERNAME, MAIL_PASSWORD)
                server.send_message(msg)
        else:
            with smtplib.SMTP(MAIL_SERVER, MAIL_PORT) as server:
                if MAIL_TLS:
                    server.starttls()
                server.login(MAIL_USERNAME, MAIL_PASSWORD)
                server.send_message(msg)
        print(f"[MAIL] ✅ Email HTML envoyé à {to_email}")
    except Exception as e:
        print(f"[MAIL] ❌ Erreur lors de l'envoi de l'email : {e}")


def build_validation_html(
    person_fullname: str,
    mois_nom: str,
    equipe_nom: str,
    validator_fullname: str,
    footer_name: str,
    gardes_rows: list[tuple[str, str, str]] | None = None,
) -> str:
    """
    Construit le corps HTML du mail de validation.
    - gardes_rows : liste de tuples (date_str, slot, piquet_lib)
    """

    rows_html = ""
    if gardes_rows:
        for date_str, slot, piquet in gardes_rows:
            rows_html += f"""
            <tr>
              <td style="padding:6px 8px;border-bottom:1px solid #ddd;">{date_str}</td>
              <td style="padding:6px 8px;border-bottom:1px solid #ddd;">{slot}</td>
              <td style="padding:6px 8px;border-bottom:1px solid #ddd;">{piquet}</td>
            </tr>
            """

    table_html = (
        f"""
        <table style="width:100%;border-collapse:collapse;margin-top:15px;">
          <thead style="background:#e9eefc;">
            <tr>
              <th align="left" style="padding:8px;border-bottom:2px solid #ccc;">Date</th>
              <th align="left" style="padding:8px;border-bottom:2px solid #ccc;">Créneau</th>
              <th align="left" style="padding:8px;border-bottom:2px solid #ccc;">Piquet</th>
            </tr>
          </thead>
          <tbody>{rows_html}</tbody>
        </table>
        """ if gardes_rows else
        "<p>Vous n'avez aucune garde affectée sur ce mois.</p>"
    )

    return f"""
    <html>
    <body style="font-family:Arial, sans-serif; background-color:#f4f6fa; padding:0; margin:0;">
      <div style="max-width:600px;margin:30px auto;background:white;border-radius:10px;overflow:hidden;box-shadow:0 2px 6px rgba(0,0,0,0.15);">
        <div style="background:#c1121f;padding:20px;text-align:center;color:white;">
          <h2 style="margin:0;">🚒 GARDE SPV – CSP SAINT-LÔ</h2>
        </div>
        <div style="padding:20px;color:#0b0f20;">
          <p>Bonjour{(' ' + person_fullname) if person_fullname else ''},</p>
          <p>
            La <strong>feuille de garde du mois de {mois_nom}</strong> a été validée par
            <strong>{validator_fullname}</strong> pour l’équipe <strong>{equipe_nom}</strong>.
          </p>
          <p style="margin-top:10px;">
            Voici la liste de vos gardes pour ce mois :
          </p>

          {table_html}

          <p style="margin-top:25px;color:#555;">
            Bien cordialement,<br>
            <strong>{footer_name}</strong>
          </p>
        </div>
        <div style="background:#0b0f20;color:#aaa;padding:10px;text-align:center;font-size:12px;">
          Message automatique – ne pas répondre
        </div>
      </div>
    </body>
    </html>
    """