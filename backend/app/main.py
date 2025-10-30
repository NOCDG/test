from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.db.base import Base
from app.db.session import engine, SessionLocal
from app.api.routes import auth, users_me, health, personnel, competences, equipes, piquets, gardes, affectations, roles
from app.db.seed_holidays_fr import seed as seed_holidays

app = FastAPI(title="FEUILLE_GARDE API")

# 💡 En dev, autorise tout pour débloquer. Tu pourras resserrer plus tard.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173","http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as s:
        seed_holidays(s)

app.include_router(health.router)
app.include_router(personnel.router)
app.include_router(competences.router)
app.include_router(equipes.router)
app.include_router(piquets.router)
app.include_router(gardes.router)
app.include_router(affectations.router)
app.include_router(auth.router)
app.include_router(users_me.router)
app.include_router(roles.router)

# DEBUG — affiche toutes les routes chargées
for r in app.routes:
    try:
        print("ROUTE:", r.path, getattr(r, "methods", None), getattr(r, "name", None))
    except Exception:
        pass
