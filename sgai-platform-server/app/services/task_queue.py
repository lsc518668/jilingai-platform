"""模拟 AI 生成任务队列"""
import asyncio
import uuid
import random
from datetime import datetime
from ..database import get_db
from ..config import POINTS_COST

# 模拟结果图片（使用平台 logo 作为示意）
PLACEHOLDER_IMAGES = [
    "/images/logo.png",
]

SAMPLE_PROMPTS = {
    "kling": "一只可爱的橘猫在窗台上晒太阳，毛发在阳光下发着金光，镜头缓慢推进",
    "jimeng": "职场短剧：年轻白领在办公室完成了一项重要任务，同事们为她鼓掌庆祝",
    "banana": "一位穿着汉服的少女站在樱花树下，花瓣飘落，画面唯美",
    "gpt-image": "A serene Japanese garden with cherry blossoms and a wooden bridge over a koi pond",
    "wanxiang": "视频换脸后的人物自然地走在城市街道上，表情丰富，动作流畅",
    "hotcopy": "复刻爆款视频的构图和运镜方式，生成类似风格的短视频",
    "video-sales": "一位主播热情地介绍产品的特点，展示使用效果，画面专业",
    "design": "现代风格客厅，大落地窗，浅色木地板，简约家具，温馨灯光",
    "product-note": "这款产品真的是太好用了！效果惊艳，性价比超高，强烈推荐！",
    "inpaint": "将图片中不需要的物体去除，并自动填充背景使其自然融合",
    "imitate": "参考上传图片的艺术风格，生成一张全新的相似风格作品",
    "handhold": "一只白皙的手优雅地握着产品，背景是简约的白色桌面",
    "tryon": "虚拟换装：将选定服装自然地穿在人物身上，褶皱和光影效果逼真",
}


async def simulate_generation(tool: str, task_id: str, user_id: int):
    """模拟 AI 生成过程"""
    # 模拟 3-8 秒的生成时间
    delay = random.uniform(3, 8)
    await asyncio.sleep(delay)

    db = await get_db()
    try:
        # 随机选择成功或偶尔失败
        success = random.random() > 0.05  # 95% 成功率

        if success:
            result_url = f"https://feishuzhuanyong168.oss-cn-beijing.aliyuncs.com/uploads/tenant_6/202605/69f5eb3ed478a_1777724222.png"
            result_text = SAMPLE_PROMPTS.get(tool, "生成完成")
            await db.execute(
                """UPDATE task_history
                   SET status = 'done', result_url = ?, result_files = ?
                   WHERE id = ?""",
                (result_url, f'["{result_url}"]', task_id)
            )
        else:
            await db.execute(
                "UPDATE task_history SET status = 'failed' WHERE id = ?",
                (task_id,)
            )

        await db.commit()
    finally:
        await db.close()


async def create_task(user_id: int, tool: str, params: dict) -> dict:
    """创建生成任务"""
    task_id = f"task_{uuid.uuid4().hex[:12]}"
    points_cost = POINTS_COST.get(tool, 0)

    db = await get_db()
    try:
        # 扣减积分
        if points_cost > 0:
            cursor = await db.execute("SELECT points FROM users WHERE id = ?", (user_id,))
            row = await cursor.fetchone()
            if not row or row["points"] < points_cost:
                raise Exception("积分不足")

            await db.execute(
                "UPDATE users SET points = points - ? WHERE id = ?",
                (points_cost, user_id)
            )
            await db.execute(
                "INSERT INTO points_log (user_id, action, points_change) VALUES (?, ?, ?)",
                (user_id, f"生成任务 - {tool}", -points_cost)
            )

        # 创建任务记录
        import json
        await db.execute(
            """INSERT INTO task_history (id, user_id, tool, params, status, points_cost)
               VALUES (?, ?, ?, ?, 'processing', ?)""",
            (task_id, user_id, tool, json.dumps(params, ensure_ascii=False), points_cost)
        )
        await db.commit()

        # 异步启动模拟生成
        asyncio.create_task(simulate_generation(tool, task_id, user_id))

        cursor = await db.execute("SELECT points FROM users WHERE id = ?", (user_id,))
        row = await cursor.fetchone()
        remaining_points = row["points"] if row else 0

        return {
            "taskId": task_id,
            "remainingPoints": remaining_points,
            "pointsCost": points_cost,
        }
    finally:
        await db.close()
