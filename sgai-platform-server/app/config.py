"""应用配置"""
import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

DATABASE_PATH = os.path.join(BASE_DIR, "data", "sgai.db")
UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")

SECRET_KEY = os.environ.get("SECRET_KEY", "sgai-platform-secret-key-2026")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

CORS_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

POINTS_COST = {
    "banana": 30,
    "imitate": 100,
    "handhold": 150,
    "gpt-image": 200,
    "inpaint": 200,
    "product-note": 200,
    "tryon": 300,
    "design": 300,
    "video-sales": 400,
    "kling": 500,
    "jimeng": 520,
    "wanxiang": 600,
    "hotcopy": 20,
}
