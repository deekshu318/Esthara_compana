import os
import sys
import time
import logging
from datetime import datetime
from fastapi import FastAPI, Request, status, Depends
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from sqlalchemy.orm import Session
from alembic.config import Config
from alembic import command
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

# Setup Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Rate Limiter
limiter = Limiter(key_func=get_remote_address)

app = FastAPI(title="Taskra API", version="1.0.0")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Add current and parent dir to path
sys.path.append(os.path.dirname(__file__))

from database import engine, Base, SessionLocal, get_db
from routers import auth as auth_router, projects, tasks, admin
import models, auth as auth_utils

# CORS configuration
allowed_origins = os.getenv("CORS_ORIGINS", "*").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request Logging Middleware
@app.middleware("http")
async def log_requests(request: Request, call_next):
    start_time = time.time()
    response = await call_next(request)
    duration = time.time() - start_time
    logger.info(
        f"Method: {request.method} Path: {request.url.path} "
        f"Status: {response.status_code} Duration: {duration:.4f}s"
    )
    return response

# Health Check
@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "timestamp": datetime.utcnow().isoformat(),
        "version": "1.0.0"
    }

# Include API Routers
app.include_router(auth_router.router, prefix="/api/v1")
app.include_router(projects.router, prefix="/api/v1")
app.include_router(tasks.router, prefix="/api/v1")
app.include_router(admin.router, prefix="/api/v1")

# Exception Handlers
@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"success": False, "message": exc.detail}
    )

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"success": False, "message": "Validation error", "errors": exc.errors()}
    )

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Global Error: {exc}", exc_info=True)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"success": False, "message": "Internal server error"}
    )

# Static File Serving
FRONTEND_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend")
app.mount("/static/css", StaticFiles(directory=os.path.join(FRONTEND_DIR, "css")), name="css")
app.mount("/static/js", StaticFiles(directory=os.path.join(FRONTEND_DIR, "js")), name="js")

# Startup
@app.on_event("startup")
async def startup_event():
    logger.info("Initializing system...")
    try:
        alembic_cfg = Config(os.path.join(os.path.dirname(__file__), "alembic.ini"))
        command.upgrade(alembic_cfg, "head")
        logger.info("Database migrations synchronized.")
    except Exception as e:
        logger.error(f"Migration sync failed: {e}")

    # Seed data
    db = SessionLocal()
    try:
        # Seed Admin User
        admin_email = "admin@demo.com"
        admin_user = db.query(models.User).filter(models.User.email == admin_email).first()
        if not admin_user:
            admin_user = models.User(
                name="System Admin",
                email=admin_email,
                password_hash=auth_utils.hash_password("Admin123!"),
                role=models.UserRole.ADMIN
            )
            db.add(admin_user)

        # Seed Member User
        member_email = "member@demo.com"
        member_user = db.query(models.User).filter(models.User.email == member_email).first()
        if not member_user:
            member_user = models.User(
                name="Regular Member",
                email=member_email,
                password_hash=auth_utils.hash_password("Member123!"),
                role=models.UserRole.MEMBER
            )
            db.add(member_user)

        db.commit()
    except Exception as e:
        logger.error(f"Error seeding data: {e}")
        db.rollback()
    finally:
        db.close()

# SPA Catch-all
@app.get("/{full_path:path}")
async def serve_frontend(full_path: str):
    file_path = os.path.join(FRONTEND_DIR, full_path)
    if os.path.isfile(file_path):
        return FileResponse(file_path)
    
    file_map = {
        "": "index.html",
        "dashboard": "dashboard.html",
        "projects": "projects.html",
        "project-detail": "project-detail.html",
        "admin": "admin.html",
    }
    
    filename = file_map.get(full_path.strip("/"), "index.html")
    if not filename.endswith(".html"): filename += ".html"
    
    target_path = os.path.join(FRONTEND_DIR, filename)
    if os.path.exists(target_path):
        return FileResponse(target_path)
    return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))
