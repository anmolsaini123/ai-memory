from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from contextlib import asynccontextmanager

from app.core.config import settings
from app.core.database import engine
from app.core.scheduler import start_scheduler
from app.auth.router import router as auth_router
from app.memory.router import router as memory_router
from app.chat.router import router as chat_router
from app.documents.router import router as documents_router
from app.reminders.router import router as reminders_router
from app.projects.router import router as projects_router # Naya

@asynccontextmanager
async def lifespan(app: FastAPI):
    start_scheduler()
    yield

app = FastAPI(title=settings.APP_NAME, debug=settings.DEBUG, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(memory_router)
app.include_router(chat_router)
app.include_router(documents_router)
app.include_router(reminders_router)
app.include_router(projects_router) # Naya

@app.get("/")
def root():
    return {"app": settings.APP_NAME, "status": "running"}

@app.get("/health")
def health():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db_ok = True
        db_error = None
    except Exception as e:
        db_ok = False
        db_error = str(e)

    return {
        "status": "ok" if db_ok else "degraded",
        "database": "connected" if db_ok else "error",
        "db_error": db_error,
    }