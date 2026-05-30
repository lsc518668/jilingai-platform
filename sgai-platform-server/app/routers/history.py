"""历史记录路由"""
import json
from fastapi import APIRouter, Depends
from ..database import get_db
from ..models.common import ApiResponse, TaskQueryParams
from ..services.auth import get_current_user

router = APIRouter(prefix="/api/history", tags=["历史记录"])


@router.get("/list")
async def history_list(tool: str = None, page: int = 1, pageSize: int = 20, user: dict = Depends(get_current_user)):
    db = await get_db()
    try:
        where = "WHERE user_id = ?"
        params = [user["id"]]
        if tool:
            where += " AND tool = ?"
            params.append(tool)

        offset = (page - 1) * pageSize
        cursor = await db.execute(
            f"SELECT * FROM task_history {where} ORDER BY created_at DESC LIMIT ? OFFSET ?",
            params + [pageSize, offset]
        )
        rows = []
        for r in await cursor.fetchall():
            item = dict(r)
            if item.get("result_files"):
                try:
                    item["result_files"] = json.loads(item["result_files"])
                except Exception:
                    pass
            rows.append(item)
        return ApiResponse(data={"list": rows, "page": page, "pageSize": pageSize})
    finally:
        await db.close()


@router.get("/detail/{task_id}")
async def history_detail(task_id: str, user: dict = Depends(get_current_user)):
    db = await get_db()
    try:
        cursor = await db.execute(
            "SELECT * FROM task_history WHERE id = ? AND user_id = ?",
            (task_id, user["id"])
        )
        row = await cursor.fetchone()
        if not row:
            return ApiResponse(code=404, message="任务不存在")
        item = dict(row)
        if item.get("result_files"):
            try:
                item["result_files"] = json.loads(item["result_files"])
            except Exception:
                pass
        return ApiResponse(data=item)
    finally:
        await db.close()


@router.delete("/{task_id}")
async def history_delete(task_id: str, user: dict = Depends(get_current_user)):
    db = await get_db()
    try:
        await db.execute(
            "DELETE FROM task_history WHERE id = ? AND user_id = ?",
            (task_id, user["id"])
        )
        await db.commit()
        return ApiResponse(message="已删除")
    finally:
        await db.close()
