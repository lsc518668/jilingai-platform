"""充值和通知路由"""
from fastapi import APIRouter, Depends
from ..database import get_db
from ..models.common import ApiResponse, RechargeOrderRequest
from ..services.auth import get_current_user

router = APIRouter(prefix="/api", tags=["充值通知"])


@router.get("/recharge/packages")
async def list_packages():
    db = await get_db()
    try:
        cursor = await db.execute("SELECT * FROM recharge_packages")
        return ApiResponse(data=[dict(r) for r in await cursor.fetchall()])
    finally:
        await db.close()


@router.post("/recharge/order")
async def create_order(req: RechargeOrderRequest, user: dict = Depends(get_current_user)):
    db = await get_db()
    try:
        cursor = await db.execute("SELECT * FROM recharge_packages WHERE id = ?", (req.packageId,))
        pkg = await cursor.fetchone()
        if not pkg:
            return ApiResponse(code=400, message="套餐不存在")

        total_gift = pkg["points"] + pkg["gift_points"]
        await db.execute(
            "UPDATE users SET points = points + ? WHERE id = ?",
            (total_gift, user["id"])
        )
        await db.execute(
            "INSERT INTO recharge_orders (user_id, package_id, points, price, status) VALUES (?, ?, ?, ?, 'paid')",
            (user["id"], req.packageId, total_gift, pkg["price"])
        )
        await db.execute(
            "INSERT INTO points_log (user_id, action, points_change) VALUES (?, ?, ?)",
            (user["id"], f"充值 {pkg['points']} 积分" + (f"（赠 {pkg['gift_points']}）" if pkg["gift_points"] else ""), total_gift)
        )
        await db.commit()

        cursor = await db.execute("SELECT points FROM users WHERE id = ?", (user["id"],))
        row = await cursor.fetchone()
        return ApiResponse(data={"totalPoints": row["points"], "addedPoints": total_gift})
    finally:
        await db.close()


@router.get("/notifications")
async def list_notifications():
    db = await get_db()
    try:
        cursor = await db.execute("SELECT * FROM notifications ORDER BY created_at DESC")
        return ApiResponse(data=[dict(r) for r in await cursor.fetchall()])
    finally:
        await db.close()
