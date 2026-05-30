"""用户路由"""
from fastapi import APIRouter, Depends
from ..database import get_db
from ..models.common import ApiResponse, RechargeOrderRequest
from ..services.auth import get_current_user

router = APIRouter(prefix="/api/user", tags=["用户"])


@router.get("/info")
async def user_info(user: dict = Depends(get_current_user)):
    db = await get_db()
    try:
        cursor = await db.execute("SELECT id, username, phone, points, created_at FROM users WHERE id = ?", (user["id"],))
        row = await cursor.fetchone()
        return ApiResponse(data=dict(row) if row else None)
    finally:
        await db.close()


@router.get("/points")
async def points_balance(user: dict = Depends(get_current_user)):
    db = await get_db()
    try:
        cursor = await db.execute("SELECT points FROM users WHERE id = ?", (user["id"],))
        row = await cursor.fetchone()
        return ApiResponse(data={"points": row["points"] if row else 0})
    finally:
        await db.close()


@router.get("/points-log")
async def points_log(page: int = 1, pageSize: int = 20, user: dict = Depends(get_current_user)):
    db = await get_db()
    try:
        offset = (page - 1) * pageSize
        cursor = await db.execute(
            "SELECT * FROM points_log WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?",
            (user["id"], pageSize, offset)
        )
        rows = [dict(r) for r in await cursor.fetchall()]
        return ApiResponse(data={"list": rows, "page": page, "pageSize": pageSize})
    finally:
        await db.close()
