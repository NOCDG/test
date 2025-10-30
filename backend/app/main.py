from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import CORS_ORIGINS
from app.db.base import Base
from app.db.session import engine, SessionLocal
from app.api.routes import health, personnel, competences, equipes, piquets, gardes, affectations, auth, users_me, roles
from app.db.seed_holidays_fr import seed as seed_holidays

app = FastAPI(title="FEUILLE_GARDE API")

# 💡 En dev, autorise tout pour débloquer. Tu pourras resserrer plus tard.
allow_all = CORS_ORIGINS == ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if allow_all else CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],      # autorise POST/GET/PUT/DELETE + OPTIONS (pré-vol)
    allow_headers=["*"],      # autorise Content-Type, Authorization, etc.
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