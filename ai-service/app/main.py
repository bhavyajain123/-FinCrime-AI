
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router

app = FastAPI(
    title="Financial Crime Detection AI Service",
    description="AI-powered fraud, anomaly and AML detection",
    version="1.0.0"
)

frontend_urls = os.getenv("FRONTEND_URL", "")
allowed_origins = [
    "http://localhost:5173",
    *[url.strip() for url in frontend_urls.split(",") if url.strip()]
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")


@app.get("/")
def root():
    return {
        "message": "Financial Crime Detection AI Service",
        "status": "running"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "ai-service"
    }
