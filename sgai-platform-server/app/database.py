"""SQLite 数据库管理"""
import aiosqlite
import os
import hashlib
import secrets
import bcrypt
from .config import DATABASE_PATH, UPLOAD_DIR


def hash_password(password: str) -> str:
    """使用 bcrypt 哈希密码"""
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hash_val: str) -> bool:
    """验证密码，兼容旧 SHA256 哈希（过渡期）"""
    if hash_val.startswith("$2b$") or hash_val.startswith("$2a$"):
        # bcrypt 哈希
        return bcrypt.checkpw(password.encode(), hash_val.encode())
    # 旧 SHA256 哈希（过渡期兼容）
    return hashlib.sha256(password.encode()).hexdigest() == hash_val


def is_legacy_hash(hash_val: str) -> bool:
    """判断是否为旧式 SHA256 哈希"""
    return not (hash_val.startswith("$2b$") or hash_val.startswith("$2a$"))

os.makedirs(os.path.dirname(DATABASE_PATH), exist_ok=True)
os.makedirs(UPLOAD_DIR, exist_ok=True)


async def get_db():
    db = await aiosqlite.connect(DATABASE_PATH)
    db.row_factory = aiosqlite.Row
    await db.execute("PRAGMA journal_mode=WAL")
    await db.execute("PRAGMA foreign_keys=ON")
    return db


async def init_db():
    """初始化所有表"""
    db = await get_db()
    try:
        await db.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                phone TEXT,
                points INTEGER DEFAULT 1000,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS notifications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS recharge_packages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                points INTEGER NOT NULL,
                price REAL NOT NULL,
                gift_points INTEGER DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS recharge_orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                package_id INTEGER NOT NULL,
                points INTEGER NOT NULL,
                price REAL NOT NULL,
                status TEXT DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            );

            CREATE TABLE IF NOT EXISTS points_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                action TEXT NOT NULL,
                points_change INTEGER NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            );

            CREATE TABLE IF NOT EXISTS task_history (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                tool TEXT NOT NULL,
                params TEXT,
                status TEXT DEFAULT 'processing',
                result_url TEXT,
                result_files TEXT,
                points_cost INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            );

            CREATE TABLE IF NOT EXISTS assets (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                filename TEXT NOT NULL,
                filepath TEXT NOT NULL,
                filetype TEXT,
                filesize INTEGER DEFAULT 0,
                source TEXT DEFAULT '用户上传',
                folder TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            );

            CREATE TABLE IF NOT EXISTS asset_folders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            );
        """)

        # 插入初始数据
        cursor = await db.execute("SELECT COUNT(*) as c FROM users")
        row = await cursor.fetchone()
        if row["c"] == 0:
            admin_pw = secrets.token_urlsafe(12)
            print(f"\n{'='*50}")
            print(f"[sgai] 初始管理员账号已创建")
            print(f"  用户名: 阿拉丁")
            print(f"  密码:   {admin_pw}")
            print(f"  请立即登录并修改密码！")
            print(f"{'='*50}\n")
            await db.execute(
                "INSERT INTO users (username, password_hash, phone, points) VALUES (?, ?, ?, ?)",
                ("阿拉丁", hash_password(admin_pw), "13800138000", 1000)
            )

        cursor = await db.execute("SELECT COUNT(*) as c FROM recharge_packages")
        row = await cursor.fetchone()
        if row["c"] == 0:
            packages = [
                (100, 10, 0),
                (500, 50, 50),
                (1000, 100, 200),
                (3000, 300, 900),
            ]
            await db.executemany(
                "INSERT INTO recharge_packages (points, price, gift_points) VALUES (?, ?, ?)",
                packages
            )

        cursor = await db.execute("SELECT COUNT(*) as c FROM notifications")
        row = await cursor.fetchone()
        if row["c"] == 0:
            notices = [
                ("系统升级通知", "极灵AI平台将于今晚02:00-04:00进行系统升级维护，届时部分功能可能暂时不可用。"),
                ("新功能上线", "即梦2.0视频生成功能已上线！支持Seedance视频生成，画质更高清，速度更快。"),
                ("充值优惠活动", "即日起至6月30日，充值满100元赠送20%积分，多充多送！快来参与吧。"),
            ]
            await db.executemany(
                "INSERT INTO notifications (title, content) VALUES (?, ?)",
                notices
            )

        await db.commit()
    finally:
        await db.close()
