"""全部工具路由（已弃用 — 当前使用 server.py 内联工具路由）
FIXME(Q7): 此模块与 server.py 中的工具路由重复。server.py 使用通用 JSON 接口，
此模块使用 Form-based 接口但未被任何代码导入。后续应统一到一种方式。"""
import json
from fastapi import APIRouter, Depends, UploadFile, File, Form
from ..database import get_db
from ..models.common import ApiResponse
from ..services.auth import get_current_user
from ..services.task_queue import create_task

router = APIRouter(prefix="/api", tags=["工具"])


async def handle_generate(tool: str, user: dict, params: dict, files: list = None):
    """通用生成处理"""
    try:
        result = await create_task(user["id"], tool, params)
        return ApiResponse(data=result)
    except Exception as e:
        return ApiResponse(code=400, message=str(e))


# ── 1. 可灵视频 ──
@router.post("/kling/generate")
async def kling_generate(
    prompt: str = Form(""), ratio: str = Form("16:9"), mode: str = Form("标准"),
    duration: str = Form("5s"), sound: bool = Form(False), count: int = Form(1),
    referenceImage: UploadFile = File(None), user: dict = Depends(get_current_user)
):
    return await handle_generate("kling", user, {"prompt": prompt, "ratio": ratio, "mode": mode, "duration": duration, "sound": sound, "count": count})


@router.get("/kling/status/{task_id}")
async def kling_status(task_id: str, user: dict = Depends(get_current_user)):
    return await _task_status(task_id, user)


# ── 2. 即梦2.0 ──
@router.post("/jimeng/generate")
async def jimeng_generate(
    prompt: str = Form(""), keyframeMode: bool = Form(False), ratio: str = Form("9:16"),
    quality: str = Form("720P"), duration: str = Form("5s"), count: int = Form(1),
    firstFrame: UploadFile = File(None), lastFrame: UploadFile = File(None),
    user: dict = Depends(get_current_user)
):
    return await handle_generate("jimeng", user, {"prompt": prompt, "ratio": ratio, "quality": quality, "duration": duration, "count": count, "keyframeMode": keyframeMode})


@router.get("/jimeng/status/{task_id}")
async def jimeng_status(task_id: str, user: dict = Depends(get_current_user)):
    return await _task_status(task_id, user)


# ── 3. Banana作图 ──
@router.post("/banana/generate")
async def banana_generate(
    prompt: str = Form(""), model: str = Form("图片增强版"), template: str = Form(None),
    ratio: str = Form("1:1"), count: int = Form(1),
    referenceImage: UploadFile = File(None), user: dict = Depends(get_current_user)
):
    return await handle_generate("banana", user, {"prompt": prompt, "model": model, "template": template, "ratio": ratio, "count": count})


@router.get("/banana/status/{task_id}")
async def banana_status(task_id: str, user: dict = Depends(get_current_user)):
    return await _task_status(task_id, user)


@router.get("/banana/templates")
async def banana_templates():
    return ApiResponse(data=[
        {"name": "写实摄影"}, {"name": "动漫风格"}, {"name": "3D渲染"}, {"name": "扁平插画"},
        {"name": "水彩风格"}, {"name": "素描线稿"}, {"name": "油画质感"}, {"name": "像素艺术"},
        {"name": "赛博朋克"}, {"name": "水墨国风"}, {"name": "极简主义"}, {"name": "复古胶片"},
    ])


# ── 4. Image生成 ──
@router.post("/gpt-image/generate")
async def gpt_image_generate(
    prompt: str = Form(""), ratio: str = Form("1:1"), quality: str = Form("标准"),
    count: int = Form(1), referenceImage: UploadFile = File(None),
    user: dict = Depends(get_current_user)
):
    return await handle_generate("gpt-image", user, {"prompt": prompt, "ratio": ratio, "quality": quality, "count": count})


@router.get("/gpt-image/status/{task_id}")
async def gpt_image_status(task_id: str, user: dict = Depends(get_current_user)):
    return await _task_status(task_id, user)


# ── 5. 视频换人 ──
@router.post("/wanxiang/generate")
async def wanxiang_generate(
    swapType: str = Form("换脸"), prompt: str = Form(""),
    videoFile: UploadFile = File(None), faceImage: UploadFile = File(None),
    user: dict = Depends(get_current_user)
):
    return await handle_generate("wanxiang", user, {"swapType": swapType, "prompt": prompt})


@router.get("/wanxiang/status/{task_id}")
async def wanxiang_status(task_id: str, user: dict = Depends(get_current_user)):
    return await _task_status(task_id, user)


# ── 6. 爆款复刻 ──
@router.post("/hotcopy/generate")
async def hotcopy_generate(
    duration: str = Form("10s"), videoFile: UploadFile = File(None),
    user: dict = Depends(get_current_user)
):
    return await handle_generate("hotcopy", user, {"duration": duration})


@router.get("/hotcopy/status/{task_id}")
async def hotcopy_status(task_id: str, user: dict = Depends(get_current_user)):
    return await _task_status(task_id, user)


# ── 7. 视频口播带货 ──
@router.post("/video-sales/generate")
async def video_sales_generate(
    script: str = Form(""), voice: str = Form("女声"), speed: str = Form("正常"),
    productImage: UploadFile = File(None), user: dict = Depends(get_current_user)
):
    return await handle_generate("video-sales", user, {"script": script, "voice": voice, "speed": speed})


@router.get("/video-sales/status/{task_id}")
async def video_sales_status(task_id: str, user: dict = Depends(get_current_user)):
    return await _task_status(task_id, user)


# ── 8. 装修设计 ──
@router.post("/design/generate")
async def design_generate(
    prompt: str = Form(""), roomType: str = Form("客厅"), style: str = Form("现代"),
    count: int = Form(1), referenceImage: UploadFile = File(None),
    user: dict = Depends(get_current_user)
):
    return await handle_generate("design", user, {"prompt": prompt, "roomType": roomType, "style": style, "count": count})


@router.get("/design/status/{task_id}")
async def design_status(task_id: str, user: dict = Depends(get_current_user)):
    return await _task_status(task_id, user)


# ── 9. 电商笔记 ──
@router.post("/product-note/generate")
async def product_note_generate(
    productName: str = Form(""), productLink: str = Form(None), platform: str = Form("抖音"),
    style: str = Form("种草"), prompt: str = Form(""), user: dict = Depends(get_current_user)
):
    return await handle_generate("product-note", user, {"productName": productName, "productLink": productLink, "platform": platform, "style": style, "prompt": prompt})


@router.get("/product-note/status/{task_id}")
async def product_note_status(task_id: str, user: dict = Depends(get_current_user)):
    return await _task_status(task_id, user)


# ── 10. 局部编辑 ──
@router.post("/inpaint/generate")
async def inpaint_generate(
    prompt: str = Form(""), count: int = Form(1),
    imageFile: UploadFile = File(None), user: dict = Depends(get_current_user)
):
    return await handle_generate("inpaint", user, {"prompt": prompt, "count": count})


@router.get("/inpaint/status/{task_id}")
async def inpaint_status(task_id: str, user: dict = Depends(get_current_user)):
    return await _task_status(task_id, user)


# ── 11. 一键仿图 ──
@router.post("/imitate/generate")
async def imitate_generate(
    prompt: str = Form(""), ratio: str = Form("1:1"), count: int = Form(1),
    referenceImage: UploadFile = File(None), user: dict = Depends(get_current_user)
):
    return await handle_generate("imitate", user, {"prompt": prompt, "ratio": ratio, "count": count})


@router.get("/imitate/status/{task_id}")
async def imitate_status(task_id: str, user: dict = Depends(get_current_user)):
    return await _task_status(task_id, user)


# ── 12. 手持产品 ──
@router.post("/handhold/generate")
async def handhold_generate(
    handType: str = Form("双手"), prompt: str = Form(""),
    productImage: UploadFile = File(None), user: dict = Depends(get_current_user)
):
    return await handle_generate("handhold", user, {"handType": handType, "prompt": prompt})


@router.get("/handhold/status/{task_id}")
async def handhold_status(task_id: str, user: dict = Depends(get_current_user)):
    return await _task_status(task_id, user)


# ── 13. 一键换装 ──
@router.post("/tryon/generate")
async def tryon_generate(
    personImage: UploadFile = File(None), clothImage: UploadFile = File(None),
    user: dict = Depends(get_current_user)
):
    return await handle_generate("tryon", user, {})


@router.get("/tryon/status/{task_id}")
async def tryon_status(task_id: str, user: dict = Depends(get_current_user)):
    return await _task_status(task_id, user)


# ── 14. 资产管理 ──
@router.post("/assets/upload")
async def assets_upload(
    file: UploadFile = File(None), folder: str = Form(None),
    user: dict = Depends(get_current_user)
):
    return ApiResponse(message="上传成功", data={"id": "asset_1", "filename": file.filename if file else "unknown"})


# ── 通用任务状态查询 ──
async def _task_status(task_id: str, user: dict):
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
