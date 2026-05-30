"""资产管理路由"""
import uuid
import os
import aiofiles
from fastapi import APIRouter, Depends, UploadFile, File, Form
from ..database import get_db
from ..models.common import ApiResponse
from ..services.auth import get_current_user
from ..config import UPLOAD_DIR

router = APIRouter(prefix="/api/assets", tags=["资产管理"])


@router.get("/list")
async def assets_list(
    filter: str = None, folder: str = None, page: int = 1, pageSize: int = 50,
    user: dict = Depends(get_current_user)
):
    db = await get_db()
    try:
        where = "WHERE user_id = ?"
        params = [user["id"]]
        if filter and filter != "全部":
            where += " AND source = ?"
            params.append(filter)
        if folder:
            where += " AND folder = ?"
            params.append(folder)

        cursor = await db.execute(f"SELECT COUNT(*) as c FROM assets {where}", params)
        total = (await cursor.fetchone())["c"]

        offset = (page - 1) * pageSize
        cursor = await db.execute(
            f"SELECT * FROM assets {where} ORDER BY created_at DESC LIMIT ? OFFSET ?",
            params + [pageSize, offset]
        )
        rows = [dict(r) for r in await cursor.fetchall()]
        return ApiResponse(data={"list": rows, "total": total, "page": page, "pageSize": pageSize})
    finally:
        await db.close()


@router.post("/upload")
async def assets_upload(
    file: UploadFile = File(...), folder: str = Form(None),
    user: dict = Depends(get_current_user)
):
    asset_id = f"asset_{uuid.uuid4().hex[:8]}"
    ext = os.path.splitext(file.filename or "file")[1]
    filename = f"{asset_id}{ext}"
    filepath = os.path.join(UPLOAD_DIR, filename)

    async with aiofiles.open(filepath, "wb") as f:
        content = await file.read()
        await f.write(content)

    db = await get_db()
    try:
        await db.execute(
            "INSERT INTO assets (id, user_id, filename, filepath, filetype, filesize, source, folder) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (asset_id, user["id"], file.filename, filepath, ext, len(content), "用户上传", folder)
        )
        await db.commit()
        return ApiResponse(data={"id": asset_id, "filename": file.filename, "url": f"/uploads/{filename}"})
    finally:
        await db.close()


@router.post("/folder")
async def create_folder(name: str = Form(...), user: dict = Depends(get_current_user)):
    db = await get_db()
    try:
        await db.execute(
            "INSERT INTO asset_folders (user_id, name) VALUES (?, ?)",
            (user["id"], name)
        )
        await db.commit()
        return ApiResponse(message="文件夹已创建")
    finally:
        await db.close()


@router.delete("/{asset_id}")
async def delete_asset(asset_id: str, ids: str = None, user: dict = Depends(get_current_user)):
    """支持单个或批量删除"""
    db = await get_db()
    try:
        if ids:
            id_list = ids.split(",")
            for aid in id_list:
                await db.execute("DELETE FROM assets WHERE id = ? AND user_id = ?", (aid.strip(), user["id"]))
        else:
            await db.execute("DELETE FROM assets WHERE id = ? AND user_id = ?", (asset_id, user["id"]))
        await db.commit()
        return ApiResponse(message="已删除")
    finally:
        await db.close()


@router.get("/usage")
async def assets_usage(user: dict = Depends(get_current_user)):
    db = await get_db()
    try:
        cursor = await db.execute(
            "SELECT COUNT(*) as count, COALESCE(SUM(filesize), 0) as totalSize FROM assets WHERE user_id = ?",
            (user["id"],)
        )
        row = await cursor.fetchone()
        return ApiResponse(data={"count": row["count"], "totalSize": row["totalSize"], "maxSize": 1073741824})
    finally:
        await db.close()
