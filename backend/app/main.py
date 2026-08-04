import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import init_db
from app.routers.complaints import router as complaints_router
from app.routers.ai_agent import router as agent_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize database tables on startup."""
    logger.info("Starting up Pharma CCMS API...")
    await init_db()
    logger.info("Database tables initialized.")
    yield
    logger.info("Shutting down Pharma CCMS API.")


app = FastAPI(
    title="Pharma CCMS API",
    description="AI-Powered Customer Complaint Management System for Pharmaceutical Manufacturing",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS — allow the React dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(complaints_router)
app.include_router(agent_router)


@app.get("/", tags=["Health"])
async def root():
    return {
        "service": "Pharma CCMS API",
        "version": "1.0.0",
        "status": "operational",
        "docs": "/docs",
    }


@app.get("/health", tags=["Health"])
async def health():
    return {"status": "healthy"}
