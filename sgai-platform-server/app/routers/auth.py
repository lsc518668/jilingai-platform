"""认证路由"""
import traceback
from fastapi import APIRouter, HTTPException
from ..database import get_db, verify_password, hash_password
from ..models.common import ApiResponse, LoginRequest, CodeLoginRequest
from ..services.auth import create_access_token

router = APIRouter(prefix="/api/auth", tags=["认证"])


@router.post("/login")
async def login(req: LoginRequest):
    try:
        db = await get_db()
        try:
            cursor = await db.execute("SELECT * FROM users WHERE username = ?", (req.username,))
            user = await cursor.fetchone()
            if not user or not verify_password(req.password, user["password_hash"]):
                raise HTTPException(status_code=401, detail="用户名或密码错误")
            token = create_access_token(user["id"], user["username"])
            return ApiResponse(data={
                "token": token,
                "user": {"id": user["id"], "username": user["username"], "points": user["points"]}
            })
        finally:
            await db.close()
    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/login-by-code")
async def login_by_code(req: CodeLoginRequest):
    """验证码登录（模拟：任意6位验证码均可登录）"""
    db = await get_db()
    try:
        cursor = await db.execute("SELECT * FROM users WHERE phone = ?", (req.phone,))
        user = await cursor.fetchone()
        if not user:
            # 自动注册
            await db.execute(
                "INSERT INTO users (username, password_hash, phone) VALUES (?, ?, ?)",
                (f"用户{req.phone[-4:]}", hash_password("default123"), req.phone)
            )
            await db.commit()
            cursor = await db.execute("SELECT * FROM users WHERE phone = ?", (req.phone,))
            user = await cursor.fetchone()
        token = create_access_token(user["id"], user["username"])
        return ApiResponse(data={
            "token": token,
            "user": {"id": user["id"], "username": user["username"], "points": user["points"]}
        })
    finally:
        await db.close()


@router.post("/send-code")
async def send_code(phone: str = ""):
    """发送验证码（模拟）"""
    return ApiResponse(message="验证码已发送")


@router.post("/logout")
async def logout():
    return ApiResponse(message="已登出")
