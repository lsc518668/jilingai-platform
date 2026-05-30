"""极灵AI 后端服务 — FastAPI 入口"""
import os
import sys
import asyncio

# 确保项目根目录在 Python 路径中
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager

from app.config import CORS_ORIGINS, UPLOAD_DIR, DATABASE_PATH


@asynccontextmanager
async def lifespan(app: FastAPI):
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    # 如果数据库不存在，运行初始化脚本
    if not os.path.exists(DATABASE_PATH):
        from setup_db import main as setup_main
        await setup_main()
    yield


app = FastAPI(
    title="极灵AI API",
    description="极灵AI 创作平台后端服务",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 静态文件 — 上传目录
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

# 注册路由
from app.routers import auth, user, recharge, gallery, history, tools, assets

app.include_router(auth.router)
app.include_router(user.router)
app.include_router(recharge.router)
app.include_router(gallery.router)
app.include_router(history.router)
app.include_router(tools.router)
app.include_router(assets.router)


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "sgai"}


@app.post("/api/test-login")
async def test_login(req: dict = None):
    """测试端点：直接处理登录"""
    from app.database import get_db, verify_password
    db = await get_db()
    try:
        cursor = await db.execute("SELECT * FROM users WHERE id = 1")
        user = await cursor.fetchone()
        if not user:
            return {"code": 404, "message": "no user"}
        pw_ok = verify_password("lms123456", user["password_hash"])
        return {
            "code": 0,
            "message": "ok",
            "data": {
                "id": user["id"],
                "username": user["username"],
                "points": user["points"],
                "pw_ok": pw_ok,
            }
        }
    finally:
        await db.close()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
