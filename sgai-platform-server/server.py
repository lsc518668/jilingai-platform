"""极灵AI 后端 — 独立服务器"""
import asyncio, aiosqlite, hashlib, json, os, secrets, time, uuid, random, aiohttp, bcrypt

# 加载 .env 文件（简易实现，免依赖）
_ENV_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
if os.path.isfile(_ENV_PATH):
    with open(_ENV_PATH, encoding="utf-8") as _f:
        for _line in _f:
            _line = _line.strip()
            if _line and not _line.startswith("#") and "=" in _line:
                _k, _v = _line.split("=", 1)
                os.environ.setdefault(_k.strip(), _v.strip())
from datetime import datetime, timedelta, timezone
from fastapi import FastAPI, HTTPException, Depends, UploadFile, File, Form, Header
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
from pydantic import BaseModel
from typing import Optional, Any
from jose import jwt, JWTError

# ─── Config ───
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "data", "sgai.db")
UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")
SECRET_KEY = os.environ.get("SECRET_KEY", "sgai-platform-secret-2026")
ALGORITHM = "HS256"
TOKEN_EXPIRE = 60 * 24 * 7

# ─── DB Dependency (避免每个端点重复 connect + close) ───
async def get_db():
    db = await aiosqlite.connect(DB_PATH)
    db.row_factory = aiosqlite.Row
    await db.execute("PRAGMA journal_mode=WAL")
    await db.execute("PRAGMA foreign_keys=ON")
    try:
        yield db
    finally:
        await db.close()

# ─── Simple TTL Cache ───
_cache: dict[str, tuple[float, any]] = {}

def _cache_get(key: str, ttl: int = 300) -> any:
    """从缓存获取，TTL 默认 5 分钟，过期返回 None"""
    if key in _cache:
        ts, val = _cache[key]
        if time.time() - ts < ttl:
            return val
        del _cache[key]
    return None

def _cache_set(key: str, val: any):
    _cache[key] = (time.time(), val)

def _cache_clear(prefix: str = ""):
    """清除缓存：prefix 为空则清除全部"""
    if not prefix:
        _cache.clear()
    else:
        for k in list(_cache.keys()):
            if k.startswith(prefix):
                del _cache[k]

POINTS_COST = {
    "kling": 500, "jimeng": 520, "banana": 30, "gpt-image": 200,
    "wanxiang": 600, "hotcopy": 20, "video-sales": 400, "design": 300,
    "product-note": 200, "inpaint": 200, "imitate": 100, "handhold": 150, "tryon": 300,
}

# ─── Email Config ───
SMTP_HOST = os.environ.get("SMTP_HOST", "smtp.qq.com")
SMTP_PORT = int(os.environ.get("SMTP_PORT", "465"))
SMTP_USER = os.environ.get("SMTP_USER", "")
SMTP_PASS = os.environ.get("SMTP_PASS", "")
SMTP_FROM = os.environ.get("SMTP_FROM", SMTP_USER)  # 发件人，默认同 SMTP_USER

# ─── Verification Code Store (in-memory, with TTL) ───
_verification_codes: dict[str, tuple[str, float]] = {}  # email → (code, expires_at)

def _gen_code() -> str:
    """生成6位数字验证码"""
    return f"{random.randint(100000, 999999)}"

def _store_code(email: str, code: str, ttl: int = 300):
    """存储验证码，默认5分钟有效"""
    _verification_codes[email] = (code, time.time() + ttl)

def _verify_code(email: str, code: str) -> bool:
    """校验验证码，匹配后立即删除（一次性）"""
    entry = _verification_codes.get(email)
    if not entry:
        return False
    stored_code, expires = entry
    if time.time() > expires:
        del _verification_codes[email]
        return False
    if stored_code == code:
        del _verification_codes[email]
        return True
    return False

async def _send_email(to: str, code: str):
    """通过 QQ邮箱 SMTP 发送验证码"""
    if not SMTP_USER or not SMTP_PASS:
        print(f"[EMAIL] SMTP 未配置，验证码 {code} -> {to} (未发送)")
        return  # 未配置时静默跳过，前端会提示
    import smtplib
    from email.mime.text import MIMEText
    from email.header import Header
    msg = MIMEText(f"您的验证码是：{code}，5分钟内有效。请勿泄露给他人。", "plain", "utf-8")
    msg["Subject"] = Header("极灵AI - 邮箱验证码", "utf-8")
    msg["From"] = SMTP_FROM
    msg["To"] = to
    def _send():
        with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT) as s:
            s.login(SMTP_USER, SMTP_PASS)
            s.sendmail(SMTP_FROM, [to], msg.as_string())
    await asyncio.to_thread(_send)

BASE_IMG = os.environ.get("BASE_IMG_URL", os.environ.get("OSS_BUCKET_URL", ""))

# ─── Password Utils ───
def hash_password(password: str) -> str:
    """使用 bcrypt 哈希密码"""
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def verify_password(password: str, hash_val: str) -> bool:
    """验证密码，兼容旧 SHA256 哈希（过渡期）"""
    if hash_val.startswith("$2b$") or hash_val.startswith("$2a$"):
        return bcrypt.checkpw(password.encode(), hash_val.encode())
    return hashlib.sha256(password.encode()).hexdigest() == hash_val

def is_legacy_hash(hash_val: str) -> bool:
    """判断是否为旧式 SHA256 哈希"""
    return not (hash_val.startswith("$2b$") or hash_val.startswith("$2a$"))

# ─── DB Init ───
async def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    db = await aiosqlite.connect(DB_PATH)
    db.row_factory = aiosqlite.Row
    await db.execute("PRAGMA journal_mode=WAL")
    await db.execute("PRAGMA foreign_keys=ON")

    await db.executescript("""
        CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, phone TEXT, points INTEGER DEFAULT 1000, role TEXT DEFAULT 'user', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, content TEXT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS recharge_packages (id INTEGER PRIMARY KEY AUTOINCREMENT, points INTEGER NOT NULL, price REAL NOT NULL, gift_points INTEGER DEFAULT 0);
        CREATE TABLE IF NOT EXISTS recharge_orders (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, package_id INTEGER NOT NULL, points INTEGER NOT NULL, price REAL NOT NULL, status TEXT DEFAULT 'pending', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS points_log (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, action TEXT NOT NULL, points_change INTEGER NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS task_history (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, tool TEXT NOT NULL, params TEXT, status TEXT DEFAULT 'processing', result_url TEXT, result_files TEXT, points_cost INTEGER DEFAULT 0, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, completed_at TIMESTAMP);
        CREATE TABLE IF NOT EXISTS assets (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, filename TEXT NOT NULL, filepath TEXT NOT NULL, filetype TEXT, filesize INTEGER DEFAULT 0, source TEXT DEFAULT 'user_upload', folder TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS asset_folders (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, name TEXT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS reminder_history (id INTEGER PRIMARY KEY AUTOINCREMENT, content TEXT NOT NULL, editor TEXT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS gallery (id TEXT PRIMARY KEY, src TEXT NOT NULL, tag TEXT NOT NULL, title TEXT NOT NULL, is_video INTEGER DEFAULT 0, usage_count INTEGER DEFAULT 0, model_tag TEXT, ref_images TEXT, bottom_tags TEXT, full_prompt TEXT, aspect_ratio TEXT DEFAULT '1:1', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
    """)
    # Migration: add aspect_ratio to existing gallery table
    try: await db.execute("ALTER TABLE gallery ADD COLUMN aspect_ratio TEXT DEFAULT '1:1'")
    except: pass

    # 初始化默认设置
    c = await db.execute("SELECT COUNT(*) as n FROM settings WHERE key='reminder_text'")
    if (await c.fetchone())["n"] == 0:
        await db.execute("INSERT INTO settings (key,value) VALUES (?,?)",
            ("reminder_text", "温馨提醒：平台数据只保存一周，请各位用户及时保存，以免丢失"))

    c = await db.execute("SELECT COUNT(*) as n FROM users")
    row = await c.fetchone()
    if row["n"] == 0:
        admin_pw = secrets.token_urlsafe(12)
        print(f"\n{'='*50}")
        print(f"[sgai] 初始管理员账号已创建")
        print(f"  用户名: admin")
        print(f"  密码:   {admin_pw}")
        print(f"  请立即登录并修改密码！")
        print(f"{'='*50}\n")
        await db.execute("INSERT INTO users (username, password_hash, phone, points, role) VALUES (?,?,?,?,?)",
            ("admin", hash_password(admin_pw), "13800138000", 10000, "admin"))
        await db.executemany("INSERT INTO recharge_packages (points,price,gift_points) VALUES (?,?,?)",
            [(100,10,0),(500,50,50),(1000,100,200),(3000,300,900)])
        notices = [
            (chr(0x7cfb)+chr(0x7edf)+chr(0x5347)+chr(0x7ea7)+chr(0x901a)+chr(0x77e5),
             chr(0x7075)+chr(0x72d0)+chr(0x0041)+chr(0x0049)+chr(0x5e73)+chr(0x53f0)+chr(0x5c06)+chr(0x4e8e)+chr(0x4eca)+chr(0x665a)
             +chr(0x0030)+chr(0x0032)+chr(0x003a)+chr(0x0030)+chr(0x0030)+chr(0x002d)+chr(0x0030)+chr(0x0034)+chr(0x003a)+chr(0x0030)+chr(0x0030)
             +chr(0x8fdb)+chr(0x884c)+chr(0x7cfb)+chr(0x7edf)+chr(0x5347)+chr(0x7ea7)+chr(0x7ef4)+chr(0x62a4)
             +chr(0xff0c)+chr(0x5c4a)+chr(0x65f6)+chr(0x90e8)+chr(0x5206)+chr(0x529f)+chr(0x80fd)+chr(0x53ef)+chr(0x80fd)+chr(0x6682)+chr(0x65f6)+chr(0x4e0d)+chr(0x53ef)+chr(0x7528)+chr(0x3002)),
            (chr(0x65b0)+chr(0x529f)+chr(0x80fd)+chr(0x4e0a)+chr(0x7ebf),
             chr(0x5373)+chr(0x68a6)+chr(0x0032)+chr(0x002e)+chr(0x0030)+chr(0x89c6)+chr(0x9891)+chr(0x751f)+chr(0x6210)+chr(0x529f)+chr(0x80fd)+chr(0x5df2)+chr(0x4e0a)+chr(0x7ebf)
             +chr(0xff01)+chr(0x652f)+chr(0x6301)+chr(0x0053)+chr(0x0065)+chr(0x0065)+chr(0x0064)+chr(0x0061)+chr(0x006e)+chr(0x0063)+chr(0x0065)
             +chr(0x89c6)+chr(0x9891)+chr(0x751f)+chr(0x6210)+chr(0xff0c)+chr(0x753b)+chr(0x8d28)+chr(0x66f4)+chr(0x9ad8)+chr(0x6e05)+chr(0xff0c)+chr(0x901f)+chr(0x5ea6)+chr(0x66f4)+chr(0x5feb)+chr(0x3002)),
            (chr(0x5145)+chr(0x503c)+chr(0x4f18)+chr(0x60e0)+chr(0x6d3b)+chr(0x52a8),
             chr(0x5373)+chr(0x65e5)+chr(0x8d77)+chr(0x81f3)+chr(0x0036)+chr(0x6708)+chr(0x0033)+chr(0x0030)+chr(0x65e5)
             +chr(0xff0c)+chr(0x5145)+chr(0x503c)+chr(0x6ee1)+chr(0x0031)+chr(0x0030)+chr(0x0030)+chr(0x5143)+chr(0x8d60)+chr(0x9001)+chr(0x0032)+chr(0x0030)+chr(0x0025)+chr(0x79ef)+chr(0x5206)
             +chr(0xff0c)+chr(0x591a)+chr(0x5145)+chr(0x591a)+chr(0x9001)+chr(0xff01)+chr(0x5feb)+chr(0x6765)+chr(0x53c2)+chr(0x4e0e)+chr(0x5427)+chr(0x3002)),
        ]
        await db.executemany("INSERT INTO notifications (title,content) VALUES (?,?)", notices)

    # Seed gallery data
    c = await db.execute("SELECT COUNT(*) as n FROM gallery")
    if (await c.fetchone())["n"] == 0:
        gallery_seed = [
            ("g1",f"{BASE_IMG}/uploads/tenant_6/202605/69f5eb3ed478a_1777724222.png","图片生成","案例189：剑侠",0,54,"Image-2",json.dumps([{"src":f"{BASE_IMG}/uploads/tenant_6/202605/69f5ea132ecf4_1777723923.png","label":"参考图"}]),json.dumps(["商业创作","创意广告","产品展示","海报","武侠","抖音","小红书"]),"用这1张参考图，主要是用图1的形象，生成极灵AI——剑指天涯..."),
            ("g2",f"{BASE_IMG}/uploads/tenant_6/202604/69f040cf01e14_1777352911.png","图片生成","个人色彩分析报告",0,32,"Image-2","[]",json.dumps(["个人形象","色彩分析","时尚","小红书"]),None),
            ("g3",f"{BASE_IMG}/uploads/prompt_template/202605/69f5c37336b02_1777714035.png","视频生成","案例182：今日运势穿搭",0,128,"可灵","[]",json.dumps(["穿搭","时尚","运势","短视频","抖音"]),None),
            ("g4",f"{BASE_IMG}/uploads/tenant_6/202605/69f7fa6518666_1777859173.png","创意视频","职场短剧",1,89,"即梦2.0","[]",json.dumps(["职场","短剧","创意","抖音","剧情"]),None),
            ("g5",f"{BASE_IMG}/uploads/tenant_6/202605/6a004b2f32c00_1778404143.png","图片生成","案例190：唐僧",0,67,"Image-2","[]",json.dumps(["角色设计","西游","古典","创意"]),None),
            ("g6",f"{BASE_IMG}/uploads/prompt_template/202605/69f5c2c0ca3e5_1777713856.jpg","智能作图","案例199：包装箱",0,45,"Banana","[]",json.dumps(["包装设计","电商","产品展示","极简"]),None),
            ("g7",f"{BASE_IMG}/uploads/prompt_template/202605/69f5c2ddae1b3_1777713885.png","图片生成","案例198：带货换人",0,93,"Image-2","[]",json.dumps(["带货","换人","电商","直播"]),None),
            ("g8",f"{BASE_IMG}/uploads/prompt_template/202605/69f5c2b4186e6_1777713844.png","图片生成","案例202：志明成都印象",0,76,"Image-2","[]",json.dumps(["城市印象","成都","插画","文旅"]),None),
            ("g9",f"{BASE_IMG}/uploads/tenant_6/202605/69f7f96b5f73e_1777858923.png","创意视频","反人性萌宠",1,156,"即梦2.0","[]",json.dumps(["萌宠","搞笑","创意","抖音","短视频"]),None),
            ("g10",f"{BASE_IMG}/uploads/prompt_template/202605/69f5c34a49fec_1777713994.png","图片生成","案例188：九宫格美女",0,112,"Image-2","[]",json.dumps(["写真","九宫格","美女","朋友圈","小红书"]),None),
            ("g11",f"{BASE_IMG}/uploads/admin/202605/6a02fb931ea1f_1778580371.png","图片生成","淘宝详情图",0,88,"Image-2","[]",json.dumps(["电商","淘宝","详情页","产品展示"]),None),
            ("g12",f"{BASE_IMG}/uploads/prompt_template/202605/69f5c36c9d071_1777714028.png","图片生成","案例184：美女头像",0,201,"Image-2","[]",json.dumps(["头像","美女","社交","写真"]),None),
            ("g13",f"{BASE_IMG}/uploads/tenant_6/202605/6a0053be31d81_1778406334.png","图片生成","案例191：古风美人",0,145,"Image-2","[]",json.dumps(["古风","美人","工笔画","传统","艺术"]),None),
            ("g14",f"{BASE_IMG}/uploads/prompt_template/202605/69f5c2ba3a30e_1777713850.png","图片生成","案例197：产品展示",0,63,"Image-2","[]",json.dumps(["产品展示","摄影","电商","品牌"]),None),
            ("g15",f"{BASE_IMG}/uploads/tenant_6/202605/69f5e8edc630b_1777723629.png","图片生成","案例185：风景壁纸",0,178,"Image-2","[]",json.dumps(["壁纸","风景","自然","高清"]),None),
            ("g16",f"{BASE_IMG}/uploads/prompt_template/202605/69f5c36fe4f64_1777714031.png","图片生成","案例183：动漫角色",0,234,"Image-2","[]",json.dumps(["动漫","二次元","角色设计","日系"]),None),
            ("g17",f"{BASE_IMG}/uploads/tenant_6/202605/69fee10dacc72_1778311437.png","创意视频","萌宠合集",1,198,"即梦2.0","[]",json.dumps(["萌宠","合集","可爱","抖音","视频"]),None),
            ("g18",f"{BASE_IMG}/uploads/tenant_6/202605/69fee047bee62_1778311239.png","图片生成","案例186：城市夜景",0,56,"Image-2","[]",json.dumps(["夜景","城市","赛博朋克","摄影"]),None),
            ("g19",f"{BASE_IMG}/uploads/prompt_template/202605/69f5c2e24d2ce_1777713890.png","图片生成","案例201：美食摄影",0,91,"Image-2","[]",json.dumps(["美食","摄影","餐饮","摆盘"]),None),
            ("g20",f"{BASE_IMG}/uploads/tenant_6/202605/69f5e8c073ed5_1777723584.png","图片生成","案例187：时尚穿搭",0,167,"Image-2","[]",json.dumps(["穿搭","时尚","博主","小红书"]),None),
            ("g21",f"{BASE_IMG}/uploads/tenant_6/202605/69f5e93e3dc10_1777723710.png","图片生成","案例192：珠宝首饰",0,72,"Image-2","[]",json.dumps(["珠宝","首饰","奢侈品","摄影"]),None),
            ("g22",f"{BASE_IMG}/uploads/tenant_6/202605/6a0049da5dbae_1778403802.png","图片生成","案例193：家具展示",0,48,"Image-2","[]",json.dumps(["家具","室内","电商","家居"]),None),
            ("g23",f"{BASE_IMG}/uploads/tenant_6/202605/6a0040bdec7ad_1778401469.png","图片生成","案例194：汽车广告",0,83,"Image-2","[]",json.dumps(["汽车","广告","商业","动感"]),None),
            ("g24",f"{BASE_IMG}/uploads/tenant_6/202605/69feebaea7cc2_1778314158.png","图片生成","案例195：化妆品",0,134,"Image-2","[]",json.dumps(["化妆品","美妆","品牌","小红书"]),None),
        ]
        await db.executemany("INSERT INTO gallery (id,src,tag,title,is_video,usage_count,model_tag,ref_images,bottom_tags,full_prompt) VALUES (?,?,?,?,?,?,?,?,?,?)", gallery_seed)

    await db.commit()
    await db.close()

# ─── Auth helpers ───
def create_token(uid, uname, role="user"):
    return jwt.encode({"sub": str(uid), "username": uname, "role": role, "exp": datetime.now(timezone.utc) + timedelta(minutes=TOKEN_EXPIRE)}, SECRET_KEY, algorithm=ALGORITHM)

async def auth_user(authorization: str = Header(default=""), cookie: str = Header(default="", alias="Cookie")):
    token = None
    # 优先从 Authorization header 获取（向后兼容）
    if authorization.startswith("Bearer "):
        token = authorization[7:]
    # 其次从 httpOnly Cookie 获取
    elif cookie:
        for item in cookie.split("; "):
            if item.startswith("token="):
                token = item[6:]
                break
    if not token:
        raise HTTPException(401, "未登录")
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return {"id": int(payload["sub"]), "username": payload["username"], "role": payload.get("role", "user")}
    except JWTError:
        raise HTTPException(401, "登录已过期")

# ─── Models ───
class R(BaseModel):
    code: int = 0
    message: str = "success"
    data: Optional[Any] = None

class LoginReq(BaseModel):
    username: str
    password: str

class RechargeReq(BaseModel):
    packageId: int

# ─── App ───
@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield

app = FastAPI(title="sgai", lifespan=lifespan)
# ─── CORS ───
CORS_ORIGINS = os.environ.get(
    "CORS_ORIGINS",
    "http://localhost:3000,http://localhost:3001,http://localhost:5173"
).split(",")
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

# ─── Rate Limiter ───
from collections import defaultdict
_rate_limit_store: dict[str, list[float]] = defaultdict(list)

def _check_rate(key: str, max_requests: int = 5, window_seconds: int = 60) -> bool:
    """简单的滑动窗口频率限制。返回 True 表示未超限。"""
    now = time.time()
    window = [t for t in _rate_limit_store[key] if now - t < window_seconds]
    _rate_limit_store[key] = window
    if len(window) >= max_requests:
        return False
    window.append(now)
    return True

# ─── Auth ───
@app.post("/api/auth/login")
async def login(req: LoginReq, x_forwarded_for: str = Header(default=""), x_real_ip: str = Header(default="")):
    client_ip = x_real_ip or (x_forwarded_for.split(",")[0].strip() if x_forwarded_for else "unknown")
    if not _check_rate(f"login:{client_ip}", max_requests=5, window_seconds=60):
        raise HTTPException(429, "请求过于频繁，请稍后再试")
    db = await aiosqlite.connect(DB_PATH)
    db.row_factory = aiosqlite.Row
    try:
        c = await db.execute("SELECT * FROM users WHERE username = ?", (req.username,))
        user = await c.fetchone()
        if not user or not verify_password(req.password, user["password_hash"]):
            raise HTTPException(401, "用户名或密码错误")
        # 自动升级旧式 SHA256 哈希 → bcrypt
        if is_legacy_hash(user["password_hash"]):
            new_hash = hash_password(req.password)
            await db.execute("UPDATE users SET password_hash=? WHERE id=?", (new_hash, user["id"]))
            await db.commit()
        role = user["role"] or "user"
        token = create_token(user["id"], user["username"], role)
        resp = JSONResponse(
            content={"code": 0, "message": "success", "data": {"token": token, "user": {"id": user["id"], "username": user["username"], "points": user["points"], "role": role}}}
        )
        resp.set_cookie(
            key="token", value=token, httponly=True, secure=False,
            samesite="lax", max_age=TOKEN_EXPIRE * 60, path="/"
        )
        return resp
    finally:
        await db.close()

@app.post("/api/auth/send-code")
async def send_code(phone: str = ""):
    """发送邮箱验证码"""
    email = phone.strip()
    if not email or "@" not in email:
        raise HTTPException(400, "请输入有效的邮箱地址")
    code = _gen_code()
    _store_code(email, code)
    try:
        await _send_email(email, code)
    except Exception as e:
        _verification_codes.pop(email, None)
        print(f"[EMAIL] 发送失败: {e}")
        raise HTTPException(500, f"验证码发送失败，请稍后重试")
    return R(message="验证码已发送")

@app.post("/api/auth/login-by-code")
async def login_by_code(req: dict = {}):
    email = req.get("phone", "").strip()
    code = req.get("code", "").strip()
    if not email or not code:
        raise HTTPException(400, "邮箱和验证码不能为空")
    # 校验验证码
    if not _verify_code(email, code):
        raise HTTPException(400, "验证码错误或已过期")
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        c = await db.execute("SELECT * FROM users WHERE phone = ?", (email,))
        user = await c.fetchone()
        if not user:
            # 自动注册：用户名取自邮箱前缀
            uname_default = email.split("@")[0] if "@" in email else "用户" + email[-4:]
            auto_pw = uuid.uuid4().hex[:12]
            await db.execute(
                "INSERT INTO users (username, password_hash, phone) VALUES (?, ?, ?)",
                (uname_default, hash_password(auto_pw), email)
            )
            await db.commit()
            c = await db.execute("SELECT * FROM users WHERE phone = ?", (email,))
            user = await c.fetchone()
        role = user["role"] or "user"
        token = create_token(user["id"], user["username"], role)
        resp = JSONResponse(
            content={"code": 0, "message": "success", "data": {"token": token, "user": {"id": user["id"], "username": user["username"], "points": user["points"], "role": role}}}
        )
        resp.set_cookie(key="token", value=token, httponly=True, secure=False, samesite="lax", max_age=TOKEN_EXPIRE * 60, path="/")
        return resp
    finally:
        await db.close()

@app.post("/api/auth/logout")
async def logout():
    resp = JSONResponse(content={"code": 0, "message": "已登出"})
    resp.delete_cookie(key="token", path="/")
    return resp

# ─── Password Reset (login page) ───
class ResetPasswordReq(BaseModel):
    email: str
    code: str
    new_password: str

@app.post("/api/auth/reset-password")
async def reset_password(req: ResetPasswordReq):
    """忘记密码：验证码 + 新密码"""
    email = req.email.strip()
    if not _verify_code(email, req.code):
        raise HTTPException(400, "验证码错误或已过期")
    if len(req.new_password) < 6:
        raise HTTPException(400, "密码至少6位")
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        c = await db.execute("SELECT * FROM users WHERE phone = ?", (email,))
        user = await c.fetchone()
        if not user:
            raise HTTPException(404, "该邮箱未注册")
        new_hash = hash_password(req.new_password)
        await db.execute("UPDATE users SET password_hash = ? WHERE id = ?", (new_hash, user["id"]))
        await db.commit()
        return R(message="密码重置成功，请重新登录")
    finally:
        await db.close()

# ─── User ───
@app.get("/api/user/info")
async def user_info(user=Depends(auth_user)):
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        c = await db.execute("SELECT id,username,phone,points,role,created_at FROM users WHERE id=?", (user["id"],))
        row = await c.fetchone()
        return R(data=dict(row) if row else None)
    finally: await db.close()

@app.get("/api/user/points")
async def points(user=Depends(auth_user)):
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        c = await db.execute("SELECT points FROM users WHERE id=?", (user["id"],))
        row = await c.fetchone()
        return R(data={"points": row["points"] if row else 0})
    finally: await db.close()

@app.get("/api/user/points-log")
async def points_log(page: int = 1, pageSize: int = 20, user=Depends(auth_user)):
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        c = await db.execute("SELECT * FROM points_log WHERE user_id=? ORDER BY created_at DESC LIMIT ? OFFSET ?", (user["id"], pageSize, (page-1)*pageSize))
        return R(data={"list": [dict(r) for r in await c.fetchall()]})
    finally: await db.close()

# ─── Recharge ───
# ─── Change Password (logged-in) ───
class ChangePasswordReq(BaseModel):
    code: str
    new_password: str

@app.post("/api/user/change-password")
async def change_password(req: ChangePasswordReq, user=Depends(auth_user)):
    """修改密码：验证码 + 新密码（邮箱不变）"""
    if len(req.new_password) < 6:
        raise HTTPException(400, "密码至少6位")
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        c = await db.execute("SELECT phone FROM users WHERE id = ?", (user["id"],))
        row = await c.fetchone()
        if not row or not row["phone"]:
            raise HTTPException(400, "账号未绑定邮箱")
        email = row["phone"]
        if not _verify_code(email, req.code):
            raise HTTPException(400, "验证码错误或已过期")
        new_hash = hash_password(req.new_password)
        await db.execute("UPDATE users SET password_hash = ? WHERE id = ?", (new_hash, user["id"]))
        await db.commit()
        return R(message="密码修改成功")
    finally:
        await db.close()

@app.get("/api/recharge/packages")
async def list_packages():
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        c = await db.execute("SELECT * FROM recharge_packages")
        return R(data=[dict(r) for r in await c.fetchall()])
    finally: await db.close()

@app.post("/api/recharge/order")
async def create_order(req: RechargeReq, user=Depends(auth_user)):
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        c = await db.execute("SELECT * FROM recharge_packages WHERE id=?", (req.packageId,))
        pkg = await c.fetchone()
        if not pkg: return R(code=400, message="套餐不存在")
        total = pkg["points"] + pkg["gift_points"]
        await db.execute("UPDATE users SET points=points+? WHERE id=?", (total, user["id"]))
        await db.execute("INSERT INTO recharge_orders (user_id,package_id,points,price,status) VALUES (?,?,?,?,'paid')", (user["id"], req.packageId, total, pkg["price"]))
        await db.execute("INSERT INTO points_log (user_id,action,points_change) VALUES (?,?,?)", (user["id"], "充值 " + str(pkg["points"]) + " 积分", total))
        await db.commit()
        c2 = await db.execute("SELECT points FROM users WHERE id=?", (user["id"],))
        return R(data={"totalPoints": (await c2.fetchone())["points"], "addedPoints": total})
    finally: await db.close()

# ─── Notifications ───
@app.get("/api/notifications")
async def list_notifications():
    cached = _cache_get("notifications")
    if cached is not None:
        return R(data=cached)
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        c = await db.execute("SELECT * FROM notifications ORDER BY created_at DESC")
        data = [dict(r) for r in await c.fetchall()]
        _cache_set("notifications", data)
        return R(data=data)
    finally: await db.close()

# ─── Gallery ───

def _row_to_gallery(row: dict) -> dict:
    """Convert DB row to frontend GalleryItem format"""
    # Parse JSON fields
    try: ref_images = json.loads(row.get("ref_images") or "[]")
    except: ref_images = []
    try: bottom_tags = json.loads(row.get("bottom_tags") or "[]")
    except: bottom_tags = []
    return {
        "id": row["id"],
        "src": row["src"],
        "tag": row["tag"],
        "title": row["title"],
        "isVideo": bool(row.get("is_video", 0)),
        "usageCount": row.get("usage_count", 0),
        "modelTag": row.get("model_tag"),
        "refImages": ref_images,
        "bottomTags": bottom_tags,
        "fullPrompt": row.get("full_prompt"),
        "aspectRatio": row.get("aspect_ratio", "1:1"),
    }

@app.get("/api/gallery/list")
async def gallery_list(tag: str = None, search: str = None, page: int = 1, pageSize: int = 20):
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        where = []; params = []
        if tag:
            where.append("tag = ?"); params.append(tag)
        if search:
            where.append("(title LIKE ? OR tag LIKE ? OR full_prompt LIKE ?)")
            s = f"%{search}%"; params.extend([s, s, s])
        where_sql = ("WHERE " + " AND ".join(where)) if where else ""
        c = await db.execute(f"SELECT COUNT(*) as total FROM gallery {where_sql}", params)
        total = (await c.fetchone())["total"]
        offset = (page - 1) * pageSize
        c = await db.execute(f"SELECT * FROM gallery {where_sql} ORDER BY created_at DESC LIMIT ? OFFSET ?", [*params, pageSize, offset])
        rows = [_row_to_gallery(dict(r)) for r in await c.fetchall()]
        return R(data={"list": rows, "total": total})
    finally:
        await db.close()

@app.get("/api/gallery/detail/{item_id}")
async def gallery_detail(item_id: str):
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        c = await db.execute("SELECT * FROM gallery WHERE id = ?", (item_id,))
        row = await c.fetchone()
        if not row: return R(code=404, message="未找到")
        return R(data=_row_to_gallery(dict(row)))
    finally:
        await db.close()

# ─── Banners (首页轮播) ───
@app.get("/api/banners")
async def get_banners():
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        # 图片轮播：前8张 is_video=0
        c = await db.execute("SELECT * FROM gallery WHERE is_video=0 ORDER BY usage_count DESC LIMIT 8")
        images = [_row_to_gallery(dict(r)) for r in await c.fetchall()]
        # 视频轮播：前8个 is_video=1
        c = await db.execute("SELECT * FROM gallery WHERE is_video=1 ORDER BY usage_count DESC LIMIT 8")
        videos = [_row_to_gallery(dict(r)) for r in await c.fetchall()]
        return R(data={"images": images, "videos": videos})
    finally:
        await db.close()

# ─── History ───
@app.get("/api/history/list")
async def history_list(tool: str = None, page: int = 1, pageSize: int = 20, user=Depends(auth_user)):
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        is_admin = user.get("role") == "admin"
        where = "WHERE user_id=?"; params = [user["id"]]
        if not is_admin:
            where += " AND created_at >= datetime('now', '-7 days')"
        if tool:
            where += " AND tool=?"; params.append(tool)
        c = await db.execute(f"SELECT * FROM task_history {where} ORDER BY created_at DESC LIMIT ? OFFSET ?", params + [pageSize, (page-1)*pageSize])
        rows = []
        for r in await c.fetchall():
            d = dict(r)
            if d.get("result_files"):
                try: d["result_files"] = json.loads(d["result_files"])
                except: pass
            rows.append(d)
        return R(data={"list": rows})
    finally: await db.close()

@app.get("/api/history/detail/{task_id}")
async def history_detail(task_id: str, user=Depends(auth_user)):
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        c = await db.execute("SELECT * FROM task_history WHERE id=? AND user_id=?", (task_id, user["id"]))
        row = await c.fetchone()
        if not row: return R(code=404, message="未找到")
        d = dict(row)
        if d.get("result_files"):
            try: d["result_files"] = json.loads(d["result_files"])
            except: pass
        return R(data=d)
    finally: await db.close()

@app.delete("/api/history/{task_id}")
async def history_delete(task_id: str, user=Depends(auth_user)):
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        await db.execute("DELETE FROM task_history WHERE id=? AND user_id=?", (task_id, user["id"]))
        await db.commit()
        return R(message="已删除")
    finally: await db.close()

# ─── Task Queue (simulated) ───
async def simulate_task(tool, task_id, user_id, params: dict):
    """模拟任务执行：优先使用用户上传的图片，否则使用工具对应的示例图片"""
    await asyncio.sleep(random.uniform(2, 5))

    # 尝试从 params 中获取用户上传的图片/视频文件
    # 各工具使用的参数名不同，需要全部覆盖
    user_image = (
        params.get("image_url") or params.get("ref_image") or params.get("uploaded_images") or
        params.get("video_url") or params.get("face_url") or
        params.get("person_url") or params.get("cloth_url") or
        params.get("first_frame") or params.get("last_frame")
    )
    if isinstance(user_image, list) and user_image:
        user_image = user_image[0]
    elif isinstance(user_image, str) and "," in user_image:
        user_image = user_image.split(",")[0].strip()

    if user_image:
        result_url = user_image
    else:
        # 各工具的示例图片（不同 demo，不是同一张）
        sample_map = {
            "kling": f"{BASE_IMG}/uploads/tenant_6/202605/6a004b2f32c00_1778404143.png",
            "jimeng": f"{BASE_IMG}/uploads/tenant_6/202605/69f7fa6518666_1777859173.png",
            "banana": f"{BASE_IMG}/uploads/prompt_template/202605/69f5c2c0ca3e5_1777713856.jpg",
            "gpt-image": f"{BASE_IMG}/uploads/prompt_template/202605/69f5c36fe4f64_1777714031.png",
            "design": f"{BASE_IMG}/uploads/tenant_6/202605/6a0049da5dbae_1778403802.png",
            "video-sales": f"{BASE_IMG}/uploads/tenant_6/202605/69fee10dacc72_1778311437.png",
            "hotcopy": f"{BASE_IMG}/uploads/tenant_6/202605/69fee10dacc72_1778311437.png",
            "wanxiang": f"{BASE_IMG}/uploads/prompt_template/202605/69f5c37336b02_1777714035.png",
            "tryon": f"{BASE_IMG}/uploads/prompt_template/202605/69f5c36c9d071_1777714028.png",
            "inpaint": f"{BASE_IMG}/uploads/prompt_template/202605/69f5c2b4186e6_1777713844.png",
            "imitate": f"{BASE_IMG}/uploads/prompt_template/202605/69f5c2ddae1b3_1777713885.png",
            "handhold": f"{BASE_IMG}/uploads/prompt_template/202605/69f5c2ba3a30e_1777713850.png",
            "product-note": f"{BASE_IMG}/uploads/prompt_template/202605/69f5c34a49fec_1777713994.png",
        }
        result_url = sample_map.get(tool, f"{BASE_IMG}/uploads/tenant_6/202605/69f5eb3ed478a_1777724222.png")

    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    db = await aiosqlite.connect(DB_PATH)
    try:
        ok = random.random() > 0.02  # 98% 成功率
        if ok:
            await db.execute(
                "UPDATE task_history SET status='done', result_url=?, result_files=?, completed_at=? WHERE id=?",
                (result_url, json.dumps([result_url], ensure_ascii=False), now, task_id)
            )
        else:
            await db.execute("UPDATE task_history SET status='failed', completed_at=? WHERE id=?", (now, task_id))
        await db.commit()
    finally:
        await db.close()

async def create_task(user_id, tool, params):
    task_id = f"task_{uuid.uuid4().hex[:12]}"
    cost = POINTS_COST.get(tool, 0)
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        if cost > 0:
            # 原子操作：避免并发竞争条件
            c = await db.execute(
                "UPDATE users SET points = points - ? WHERE id = ? AND points >= ?",
                (cost, user_id, cost)
            )
            if c.rowcount == 0:
                raise Exception("积分不足")
            await db.execute(
                "INSERT INTO points_log (user_id,action,points_change,created_at) VALUES (?,?,?,?)",
                (user_id, f"生成任务 - {tool}", -cost, now)
            )
        await db.execute(
            "INSERT INTO task_history (id,user_id,tool,params,status,points_cost,created_at) VALUES (?,?,?,?,'processing',?,?)",
            (task_id, user_id, tool, json.dumps(params, ensure_ascii=False), cost, now)
        )
        await db.commit()
        if tool == "wanxiang":
            asyncio.create_task(real_wanxiang_task(task_id, user_id, params))
        elif tool in OCTOPUS_TOOL_MODEL:
            asyncio.create_task(real_octopus_task(tool, task_id, user_id, params))
        else:
            asyncio.create_task(simulate_task(tool, task_id, user_id, params))
        c2 = await db.execute("SELECT points FROM users WHERE id=?", (user_id,))
        return {"taskId": task_id, "remainingPoints": (await c2.fetchone())["points"], "pointsCost": cost}
    except Exception as e:
        raise HTTPException(400, str(e))
    finally: await db.close()

async def real_wanxiang_task(task_id: str, user_id: int, params: dict):
    """真实调用悟空动作控制API，后台轮询直到任务完成"""
    db = None
    try:
        # 1. 提交任务到悟空
        result = await wukong_motion_control(params)
        external_id = result.get("external_id", "")
        if not external_id:
            now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            db = await aiosqlite.connect(DB_PATH)
            await db.execute(
                "UPDATE task_history SET status='failed', completed_at=?, params=? WHERE id=?",
                (now, json.dumps({**params, "wukong_error": str(result.get("raw", "no response"))}, ensure_ascii=False), task_id)
            )
            await db.commit()
            return

        # 2. 存储外部任务ID
        db = await aiosqlite.connect(DB_PATH)
        await db.execute(
            "UPDATE task_history SET params=? WHERE id=?",
            (json.dumps({**params, "wukong_external_id": external_id}, ensure_ascii=False), task_id)
        )
        await db.commit()
        await db.close(); db = None

        # 3. 轮询悟空任务状态，最长等待 10 分钟
        for _ in range(120):  # 120 * 5s = 10 minutes
            await asyncio.sleep(5)
            qr = await wukong_query_task(external_id)
            status = qr.get("status", "")
            if status in ("succeed", "completed", "done"):
                now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
                wukong_url = qr.get("video_url", "")
                # 悟空返回的是临时签名URL，需下载后上传到自己OSS以持久化
                result_url = wukong_url
                if wukong_url:
                    perm_url = await _download_and_persist_video(wukong_url, user_id, external_id)
                    if perm_url:
                        result_url = perm_url
                db = await aiosqlite.connect(DB_PATH)
                await db.execute(
                    "UPDATE task_history SET status='done', result_url=?, result_files=?, completed_at=? WHERE id=?",
                    (result_url, json.dumps([result_url], ensure_ascii=False) if result_url else json.dumps([]), now, task_id)
                )
                await db.commit()
                return
            elif status in ("failed", "error"):
                now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
                db = await aiosqlite.connect(DB_PATH)
                await db.execute(
                    "UPDATE task_history SET status='failed', completed_at=? WHERE id=?",
                    (now, task_id)
                )
                await db.commit()
                return

        # 4. 超时
        now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        db = await aiosqlite.connect(DB_PATH)
        await db.execute(
            "UPDATE task_history SET status='failed', completed_at=? WHERE id=?",
            (now, task_id)
        )
        await db.commit()
    except Exception as e:
        now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        try:
            db = await aiosqlite.connect(DB_PATH) if db is None else db
            await db.execute(
                "UPDATE task_history SET status='failed', completed_at=? WHERE id=?",
                (now, task_id)
            )
            await db.commit()
        except:
            pass
    finally:
        if db:
            await db.close()

# ─── Tool endpoints ───
TOOLS = ["kling","jimeng","banana","gpt-image","wanxiang","hotcopy","video-sales","design","product-note","inpaint","imitate","handhold","tryon"]

def _make_generate(tool_name):
    async def _generate(all_params: dict = {}, user=Depends(auth_user)):
        return R(data=await create_task(user["id"], tool_name, all_params))
    return _generate

def _make_status(tool_name):
    async def _status(task_id: str, user=Depends(auth_user)):
        db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
        try:
            c = await db.execute("SELECT * FROM task_history WHERE id=? AND user_id=?", (task_id, user["id"]))
            row = await c.fetchone()
            if not row: return R(code=404, message="未找到")
            return R(data=dict(row))
        finally: await db.close()
    return _status

for tool_name in TOOLS:
    app.post(f"/api/{tool_name}/generate")(_make_generate(tool_name))
    app.get(f"/api/{tool_name}/status/{{task_id}}")(_make_status(tool_name))

# ─── Settings (public) ───
@app.get("/api/settings/reminder")
async def get_reminder():
    db = await aiosqlite.connect(DB_PATH)
    try:
        c = await db.execute("SELECT value FROM settings WHERE key='reminder_text'")
        row = await c.fetchone()
        return R(data={"text": row[0] if row else "温馨提醒：平台数据只保存一周，请各位用户及时保存，以免丢失"})
    finally: await db.close()

# ─── Health ───
@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "sgai-platform"}

# ─── Admin ───
USER_SCOPED_TABLES = {"task_history", "recharge_orders", "points_log"}
ADMIN_ONLY_TABLES = {"users"}  # Only admins can view all users
_allowed_tables = {"users","task_history","recharge_orders","points_log","notifications","gallery","reminder_history"}

def _safe_table(name: str) -> str:
    """校验表名是否在安全白名单中，防止 SQL 注入"""
    if not name or not name.isidentifier() or name not in _allowed_tables:
        raise HTTPException(400, "Invalid table name")
    return name

@app.get("/api/admin/stats")
async def admin_stats(user=Depends(auth_user)):
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    is_admin = user["role"] == "admin"
    try:
        stats = {}
        if is_admin:
            tables = ["users","task_history","recharge_orders","points_log","notifications"]
            for t in tables:
                st = _safe_table(t)
                c = await db.execute(f"SELECT COUNT(*) as c FROM {st}")
                row = await c.fetchone()
                stats[st] = row["c"]
        else:
            # User-scoped tables (filter by user_id)
            for t in USER_SCOPED_TABLES:
                c = await db.execute(f"SELECT COUNT(*) as c FROM {t} WHERE user_id = ?", (user["id"],))
                row = await c.fetchone()
                stats[t] = row["c"]
            # Public tables (no user_id)
            c = await db.execute("SELECT COUNT(*) as c FROM notifications")
            row = await c.fetchone()
            stats["notifications"] = row["c"]
        return R(data=stats)
    finally: await db.close()

@app.get("/api/admin/tool-stats")
async def tool_stats(user=Depends(auth_user)):
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    is_admin = user["role"] == "admin"
    try:
        if is_admin:
            c = await db.execute("SELECT tool, COUNT(*) as count FROM task_history GROUP BY tool ORDER BY count DESC")
        else:
            c = await db.execute("SELECT tool, COUNT(*) as count FROM task_history WHERE user_id = ? GROUP BY tool ORDER BY count DESC", (user["id"],))
        rows = await c.fetchall()
        data = [{"tool": r["tool"], "count": r["count"]} for r in rows]
        return R(data=data)
    finally: await db.close()

@app.get("/api/admin/{table}")
async def admin_table(table: str, page: int = 1, pageSize: int = 50, search: str = "", user=Depends(auth_user)):
    table = _safe_table(table)
    is_admin = user["role"] == "admin"
    # Users table is admin-only
    if table in ADMIN_ONLY_TABLES and not is_admin:
        return R(code=403, message="无权限访问此表")
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        offset = (page - 1) * pageSize
        where_clauses = []
        params = []
        if not is_admin and table in USER_SCOPED_TABLES:
            where_clauses.append(f"{table}.user_id = ?")
            params.append(user["id"])
        if search:
            s = f"%{search}%"
            table_search_cols = {
                "users": "CAST(users.id AS TEXT) LIKE ? OR users.username LIKE ? OR users.phone LIKE ?",
                "task_history": "CAST(task_history.id AS TEXT) LIKE ? OR task_history.tool LIKE ? OR users.username LIKE ? OR CAST(task_history.params AS TEXT) LIKE ?",
                "recharge_orders": "CAST(recharge_orders.id AS TEXT) LIKE ? OR CAST(recharge_orders.user_id AS TEXT) LIKE ? OR CAST(recharge_orders.package_id AS TEXT) LIKE ?",
                "points_log": "CAST(points_log.id AS TEXT) LIKE ? OR CAST(points_log.user_id AS TEXT) LIKE ? OR points_log.action LIKE ?",
                "notifications": "CAST(notifications.id AS TEXT) LIKE ? OR notifications.title LIKE ? OR notifications.content LIKE ?",
                "gallery": "gallery.title LIKE ?",
            }
            cols_sql = table_search_cols.get(table, "CAST(id AS TEXT) LIKE ?")
            where_clauses.append(f"({cols_sql})")
            placeholders = cols_sql.count("?")
            params.extend([s] * placeholders)
        where_sql = ("WHERE " + " AND ".join(where_clauses)) if where_clauses else ""

        # 任务历史 JOIN users 表获取用户名，并按创建时间升序
        if table == "task_history":
            count_sql = f"SELECT COUNT(*) as total FROM task_history LEFT JOIN users ON task_history.user_id = users.id {where_sql}"
            c = await db.execute(count_sql, params)
            total = (await c.fetchone())["total"]
            data_sql = f"""SELECT task_history.id, users.username, task_history.tool, task_history.params,
                           task_history.status, task_history.result_url, task_history.result_files,
                           task_history.points_cost, task_history.created_at, task_history.completed_at
                           FROM task_history LEFT JOIN users ON task_history.user_id = users.id
                           {where_sql} ORDER BY task_history.created_at DESC LIMIT ? OFFSET ?"""
            c = await db.execute(data_sql, [*params, pageSize, offset])
            rows = [dict(r) for r in await c.fetchall()]
        else:
            count_params = params[:]
            c = await db.execute(f"SELECT COUNT(*) as total FROM {table} {where_sql}", count_params)
            total = (await c.fetchone())["total"]
            order_col = "created_at" if table in ("recharge_orders", "points_log", "gallery") else "id"
            c = await db.execute(f"SELECT * FROM {table} {where_sql} ORDER BY {order_col} DESC LIMIT ? OFFSET ?", [*params, pageSize, offset])
            rows = [dict(r) for r in await c.fetchall()]
        return R(data={"list": rows, "total": total, "page": page, "pageSize": pageSize, "role": user["role"]})
    finally: await db.close()

# ─── Admin Gallery CRUD ───
class GalleryReq(BaseModel):
    id: str = ""
    src: str
    tag: str
    title: str
    is_video: int = 0
    usage_count: int = 0
    model_tag: str = ""
    ref_images: str = "[]"
    bottom_tags: str = "[]"
    full_prompt: str = ""
    aspect_ratio: str = "1:1"

@app.post("/api/admin/gallery")
async def admin_gallery_create(req: GalleryReq, user=Depends(auth_user)):
    if user["role"] != "admin": return R(code=403, message="仅管理员可操作")
    db = await aiosqlite.connect(DB_PATH)
    try:
        # Auto-generate ID if not provided
        gid = req.id if req.id else None
        if not gid:
            c = await db.execute("SELECT id FROM gallery ORDER BY CAST(SUBSTR(id, 2) AS INTEGER) DESC LIMIT 1")
            row = await c.fetchone()
            if row and row[0].startswith("g"):
                try: gid = f"g{int(row[0][1:]) + 1}"
                except: gid = "g25"
            else:
                gid = "g25"
        await db.execute("""INSERT INTO gallery (id,src,tag,title,is_video,usage_count,model_tag,ref_images,bottom_tags,full_prompt,aspect_ratio,created_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
            (gid, req.src, req.tag, req.title, req.is_video, req.usage_count, req.model_tag, req.ref_images, req.bottom_tags, req.full_prompt, req.aspect_ratio, datetime.now().strftime("%Y-%m-%d %H:%M:%S")))
        await db.commit()
        _cache_clear("gallery"); _cache_clear("banners")
        return R(data={"id": gid})
    except Exception as e:
        return R(code=400, message=f"创建失败: {str(e)}")
    finally: await db.close()

@app.put("/api/admin/gallery/{item_id}")
async def admin_gallery_update(item_id: str, req: GalleryReq, user=Depends(auth_user)):
    if user["role"] != "admin": return R(code=403, message="仅管理员可操作")
    db = await aiosqlite.connect(DB_PATH)
    try:
        await db.execute("""UPDATE gallery SET src=?,tag=?,title=?,is_video=?,usage_count=?,model_tag=?,ref_images=?,bottom_tags=?,full_prompt=?,aspect_ratio=?
            WHERE id=?""",
            (req.src, req.tag, req.title, req.is_video, req.usage_count, req.model_tag, req.ref_images, req.bottom_tags, req.full_prompt, req.aspect_ratio, item_id))
        await db.commit()
        _cache_clear("gallery"); _cache_clear("banners")
        return R()
    except Exception as e:
        return R(code=400, message=f"更新失败: {str(e)}")
    finally: await db.close()

@app.delete("/api/admin/gallery/{item_id}")
async def admin_gallery_delete(item_id: str, user=Depends(auth_user)):
    if user["role"] != "admin": return R(code=403, message="仅管理员可操作")
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        # Fetch record to get file URLs before deleting
        c = await db.execute("SELECT src, ref_images FROM gallery WHERE id = ?", (item_id,))
        row = await c.fetchone()
        if row:
            _oss_delete(row["src"])
            try:
                refs = json.loads(row["ref_images"] or "[]")
                for ref in refs:
                    if isinstance(ref, dict) and ref.get("src"):
                        _oss_delete(ref["src"])
            except: pass
        await db.execute("DELETE FROM gallery WHERE id = ?", (item_id,))
        await db.commit()
        _cache_clear("gallery"); _cache_clear("banners")
        return R()
    finally: await db.close()

class AddPointsReq(BaseModel):
    user_id: int
    points: int
    reason: str = "管理员手动充值"

@app.post("/api/admin/add-points")
async def admin_add_points(req: AddPointsReq, user=Depends(auth_user)):
    """管理员给用户添加积分"""
    if user["role"] != "admin":
        return R(code=403, message="仅管理员可操作")
    if req.points <= 0:
        return R(code=400, message="积分必须大于0")
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        # Check user exists
        c = await db.execute("SELECT id, username, points FROM users WHERE id = ?", (req.user_id,))
        target = await c.fetchone()
        if not target:
            return R(code=404, message="用户不存在")
        # Update points
        new_points = target["points"] + req.points
        await db.execute("UPDATE users SET points = ? WHERE id = ?", (new_points, req.user_id))
        # Log in points_log
        now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        await db.execute(
            "INSERT INTO points_log (user_id, points_change, action, created_at) VALUES (?, ?, ?, ?)",
            (req.user_id, req.points, req.reason, now)
        )
        await db.commit()
        return R(data={"user_id": req.user_id, "username": target["username"], "points_added": req.points, "new_balance": new_points})
    finally:
        await db.close()

class CreateNoticeReq(BaseModel):
    title: str
    content: str

@app.post("/api/admin/notifications/create")
async def admin_create_notice(req: CreateNoticeReq, user=Depends(auth_user)):
    """管理员发布系统通知"""
    if user["role"] != "admin":
        return R(code=403, message="仅管理员可操作")
    if not req.title.strip() or not req.content.strip():
        return R(code=400, message="标题和内容不能为空")
    db = await aiosqlite.connect(DB_PATH)
    try:
        now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        c = await db.execute(
            "INSERT INTO notifications (title, content, created_at) VALUES (?, ?, ?)",
            (req.title.strip(), req.content.strip(), now)
        )
        await db.commit()
        _cache_clear("notifications")
        return R(data={"id": c.lastrowid, "title": req.title, "content": req.content, "created_at": now})
    finally:
        await db.close()

class UpdateSettingReq(BaseModel):
    value: str

@app.put("/api/admin/settings/reminder")
async def admin_update_reminder(req: UpdateSettingReq, user=Depends(auth_user)):
    """管理员更新温馨提醒文案（保存历史记录）"""
    if user["role"] != "admin":
        return R(code=403, message="仅管理员可操作")
    if not req.value.strip():
        return R(code=400, message="提醒内容不能为空")
    db = await aiosqlite.connect(DB_PATH)
    try:
        now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        # 保存当前值到历史
        c = await db.execute("SELECT value FROM settings WHERE key='reminder_text'")
        old = await c.fetchone()
        old_text = old[0] if old else ""
        if old_text and old_text != req.value.strip():
            await db.execute(
                "INSERT INTO reminder_history (content, editor, created_at) VALUES (?, ?, ?)",
                (old_text, user["username"], now)
            )
        # 更新当前值
        await db.execute(
            "INSERT INTO settings (key, value, updated_at) VALUES ('reminder_text', ?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
            (req.value.strip(), now)
        )
        await db.commit()
        # 返回历史计数
        c2 = await db.execute("SELECT COUNT(*) as n FROM reminder_history")
        history_count = (await c2.fetchone())[0]
        return R(data={"text": req.value.strip(), "updated_at": now, "history_count": history_count})
    finally:
        await db.close()

@app.get("/api/admin/settings/reminder/history")
async def admin_reminder_history(page: int = 1, pageSize: int = 10, search: str = "", user=Depends(auth_user)):
    """查询温馨提醒编辑历史（支持分页+搜索）"""
    if user["role"] != "admin":
        return R(code=403, message="仅管理员可操作")
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        where = ""; params = []
        if search:
            where = "WHERE content LIKE ? OR editor LIKE ?"
            params = [f"%{search}%", f"%{search}%"]
        # 总数
        c = await db.execute(f"SELECT COUNT(*) as total FROM reminder_history {where}", params)
        total = (await c.fetchone())["total"]
        # 分页数据
        offset = (page - 1) * pageSize
        c2 = await db.execute(
            f"SELECT * FROM reminder_history {where} ORDER BY created_at DESC LIMIT ? OFFSET ?",
            [*params, pageSize, offset]
        )
        rows = [dict(r) for r in await c2.fetchall()]
        return R(data={"list": rows, "total": total, "page": page, "pageSize": pageSize})
    finally:
        await db.close()

# ─── AI Assistant (DeepSeek) ───
AI_API_KEY = os.environ.get("AI_API_KEY", "")
AI_API_URL = os.environ.get("AI_API_URL", "https://api.deepseek.com/chat/completions")
BAILIAN_API_KEY = os.environ.get("BAILIAN_API_KEY", "")

# ─── Octopus (章鱼哥) API ───
OCTOPUS_BASE_URL = os.environ.get("OCTOPUS_BASE_URL", "https://otuapi.com")
OCTOPUS_API_KEY = os.environ.get("OCTOPUS_API_KEY", "")

# ─── Wukong (悟空) 动作控制 API ───
WUKONG_API_BASE = os.environ.get("WUKONG_API_BASE", "https://api.opclab.vip")
WUKONG_API_KEY = os.environ.get("WUKONG_API_KEY", "")

# 前端工具 → OtulAPI 模型映射
OCTOPUS_TOOL_MODEL = {
    "banana": "nano_banana_2",
    "gpt-image": "gpt-image-2",
    "imitate": "nano_banana_pro-1K",
    "design": "nano_banana_pro-2K",
    "inpaint": "nano_banana_2",
    "handhold": "nano_banana_pro-1K",
    "tryon": "nano_banana_pro-1K",
    "kling": "omni_flash-10s",
    "jimeng": "sora-2-12s",
    "hotcopy": "sora-2-12s",
    "video-sales": "veo_3_1-fast-fl",
}

async def octopus_generate(tool: str, params: dict) -> dict:
    """调用章鱼哥API提交生成任务，返回 {task_id, status, raw}"""
    model = OCTOPUS_TOOL_MODEL.get(tool, "nano_banana_2")
    body = {
        "model": model,
        "prompt": params.get("prompt", ""),
    }
    # 图生图/视频参考：优先取 image_url，其次 ref_image/face_url 等
    ref_url = (params.get("image_url") or params.get("ref_image") or
               params.get("face_url") or params.get("first_frame") or
               params.get("person_url") or params.get("cloth_url") or
               params.get("product_url") or params.get("video_url"))
    if ref_url:
        body["image_url"] = ref_url if isinstance(ref_url, str) else ref_url[0] if isinstance(ref_url, list) else str(ref_url)
    # 比例
    ratio = params.get("ratio", "")
    if ratio:
        body["aspect_ratio"] = ratio
    # 张数
    count = params.get("count", 1)
    if count and int(count) > 0:
        body["n"] = int(count)
    # 质量
    quality = params.get("quality", "")
    if quality:
        body["quality"] = quality

    async with aiohttp.ClientSession() as s:
        try:
            async with s.post(
                f"{OCTOPUS_BASE_URL}/v1/videos",
                json=body,
                headers={"Authorization": f"Bearer {OCTOPUS_API_KEY}", "Content-Type": "application/json"},
                timeout=aiohttp.ClientTimeout(total=60),
            ) as resp:
                raw = await resp.json()
                if resp.status == 200 and raw.get("id"):
                    return {"task_id": raw["id"], "status": raw.get("status", "queued"), "raw": raw}
                # 尝试 data.id
                if isinstance(raw.get("data"), dict) and raw["data"].get("id"):
                    return {"task_id": raw["data"]["id"], "status": "queued", "raw": raw}
                return {"error": raw.get("message") or raw.get("error", {}).get("message", str(raw)), "raw": raw}
        except Exception as e:
            return {"error": str(e), "raw": {}}

async def octopus_query(octopus_task_id: str) -> dict:
    """查询章鱼哥任务状态，返回 {status, video_url, image_url, raw}"""
    async with aiohttp.ClientSession() as s:
        try:
            async with s.get(
                f"{OCTOPUS_BASE_URL}/v1/videos/{octopus_task_id}",
                headers={"Authorization": f"Bearer {OCTOPUS_API_KEY}"},
                timeout=aiohttp.ClientTimeout(total=30),
            ) as resp:
                raw = await resp.json()
                status = raw.get("status", "")
                # 提取结果
                video_url = ""
                image_url = ""
                # data.task_result.videos[0].url (兼容旧结构)
                task_result = raw.get("data", {}).get("task_result", raw.get("task_result", {}))
                videos = task_result.get("videos", [])
                if videos and isinstance(videos, list) and len(videos) > 0:
                    video_url = videos[0].get("url", "")
                images = task_result.get("images", [])
                if images and isinstance(images, list) and len(images) > 0:
                    image_url = images[0].get("url", "")
                # 兜底：直接取 url
                if not video_url and not image_url:
                    video_url = raw.get("video_url", "") or raw.get("url", "")
                    image_url = raw.get("image_url", "") or raw.get("result_url", "")
                return {"status": status, "video_url": video_url, "image_url": image_url, "raw": raw}
        except Exception as e:
            return {"status": "error", "error": str(e), "raw": {}}

async def real_octopus_task(tool: str, task_id: str, user_id: int, params: dict):
    """后台：提交章鱼哥任务 → 轮询 → 更新DB"""
    try:
        now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        result = await octopus_generate(tool, params)
        octopus_id = result.get("task_id", "")
        db = await aiosqlite.connect(DB_PATH)
        try:
            if not octopus_id:
                # API调用失败（余额不足等）
                err_msg = str(result.get("error", "no response"))
                new_params = json.dumps({**params, "octopus_error": err_msg}, ensure_ascii=False)
                await db.execute(
                    "UPDATE task_history SET status='failed', params=?, completed_at=? WHERE id=?",
                    (new_params, now, task_id)
                )
                await db.commit()
                await db.close()
                return
            # 记录外部ID
            await db.execute(
                "UPDATE task_history SET params=? WHERE id=?",
                (json.dumps({**params, "octopus_external_id": octopus_id}, ensure_ascii=False), task_id)
            )
            await db.commit()
            # 轮询直到完成（最长10分钟）
            for _ in range(120):
                await asyncio.sleep(5)
                qr = await octopus_query(octopus_id)
                status = qr.get("status", "")
                if status in ("succeed", "completed", "done", "success"):
                    raw_url = qr.get("video_url") or qr.get("image_url") or ""
                    result_url = raw_url
                    if raw_url and OSS_UPLOAD_ENABLED:
                        try:
                            perm_url = await _download_and_persist_video(raw_url, user_id, octopus_id)
                            if perm_url:
                                result_url = perm_url
                        except Exception:
                            pass
                    await db.execute(
                        "UPDATE task_history SET status='done', result_url=?, result_files=?, completed_at=? WHERE id=?",
                        (result_url, json.dumps([result_url], ensure_ascii=False), now, task_id)
                    )
                    await db.commit()
                    await db.close()
                    return
                elif status in ("failed", "error", "cancelled"):
                    await db.execute(
                        "UPDATE task_history SET status='failed', completed_at=? WHERE id=?",
                        (now, task_id)
                    )
                    await db.commit()
                    await db.close()
                    return
            # 超时
            await db.execute(
                "UPDATE task_history SET status='failed', completed_at=? WHERE id=?",
                (now, task_id)
            )
            await db.commit()
        finally:
            try: await db.close()
            except: pass
    except Exception as e:
        # 防止静默崩溃（如UnicodeEncodeError等）
        try:
            db2 = await aiosqlite.connect(DB_PATH)
            await db2.execute(
                "UPDATE task_history SET status='failed', params=?, completed_at=? WHERE id=?",
                (json.dumps({**params, "octopus_error": str(e)}, ensure_ascii=False),
                 datetime.now().strftime("%Y-%m-%d %H:%M:%S"), task_id)
            )
            await db2.commit()
            await db2.close()
        except:
            pass

async def wukong_motion_control(params: dict) -> dict:
    """调用悟空动作控制接口提交任务，返回 {external_id, status, raw}"""
    swap_type = params.get("swap_type", "换脸")
    quality = params.get("quality", "std")
    body = {
        "model_name": "kling-v2-6",
        "prompt": params.get("prompt", ""),
        "image_url": params.get("face_url", ""),
        "video_url": params.get("video_url", ""),
        "character_orientation": "image" if swap_type in ("换脸", "换人") else "video",
        "mode": quality,
        "keep_original_sound": "yes",
    }
    async with aiohttp.ClientSession() as session:
        async with session.post(
            f"{WUKONG_API_BASE}/kling/v1/videos/motion-control",
            json=body,
            headers={"Authorization": f"Bearer {WUKONG_API_KEY}", "Content-Type": "application/json"},
            timeout=aiohttp.ClientTimeout(total=30),
        ) as resp:
            raw = await resp.json()
            data = raw.get("data", {})
            # 悟空API 返回格式: {code, message, data: {task_id, task_status, ...}}
            return {
                "external_id": data.get("task_id", "") or raw.get("id", ""),
                "status": data.get("task_status", "submitted"),
                "raw": raw,
            }

async def wukong_query_task(external_id: str) -> dict:
    """查询悟空动作控制任务状态，返回 {status, video_url, raw}"""
    async with aiohttp.ClientSession() as session:
        async with session.get(
            f"{WUKONG_API_BASE}/kling/v1/videos/motion-control/{external_id}",
            headers={"Authorization": f"Bearer {WUKONG_API_KEY}"},
            timeout=aiohttp.ClientTimeout(total=15),
        ) as resp:
            raw = await resp.json()
            data = raw.get("data", {})
            # 悟空API视频URL在嵌套结构中: data.task_result.videos[0].url
            task_result = data.get("task_result", {}) or raw.get("task_result", {})
            videos = task_result.get("videos", [])
            video_url = videos[0].get("url", "") if videos else ""
            if not video_url:
                video_url = data.get("video_url") or raw.get("video_url") or raw.get("url") or ""
            return {
                "status": data.get("task_status", raw.get("status", "unknown")),
                "video_url": video_url,
                "raw": raw,
            }

async def _download_and_persist_video(source_url: str, user_id: int, external_id: str) -> str | None:
    """下载悟空返回的临时签名视频，上传到自有OSS，返回永久URL"""
    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(source_url, timeout=aiohttp.ClientTimeout(total=120)) as resp:
                if resp.status != 200:
                    print(f"[Wanxiang] Download video failed: HTTP {resp.status} from {source_url[:80]}...")
                    return None
                content = await resp.read()
        fid = uuid.uuid4().hex[:12]
        today = datetime.now().strftime("%Y%m")
        oss_path = f"uploads/user/{user_id}/{today}/{fid}.mp4"
        url = _oss_upload(oss_path, content, "video/mp4")
        if not url:
            url = f"{UPLOAD_BASE_URL}/uploads/user/{user_id}/{today}/{fid}.mp4"
        # 同时存本地一份
        folder = os.path.join(UPLOAD_DIR, "user", str(user_id), today)
        os.makedirs(folder, exist_ok=True)
        with open(os.path.join(folder, f"{fid}.mp4"), "wb") as f:
            f.write(content)
        print(f"[Wanxiang] Video persisted: {url}")
        return url
    except Exception as e:
        print(f"[Wanxiang] _download_and_persist_video error: {e}")
        return None

OSS_BUCKET_URL = os.environ.get("OSS_BUCKET_URL", "")
OSS_BUCKET_NAME = os.environ.get("OSS_BUCKET_NAME", "")
OSS_ENDPOINT = os.environ.get("OSS_ENDPOINT", "")
UPLOAD_BASE_URL = os.environ.get("UPLOAD_BASE_URL", "http://localhost:8000")
OSS_ACCESS_KEY_ID = os.environ.get("OSS_ACCESS_KEY_ID", "")
OSS_ACCESS_KEY_SECRET = os.environ.get("OSS_ACCESS_KEY_SECRET", "")
OSS_UPLOAD_ENABLED = bool(OSS_ACCESS_KEY_ID and OSS_ACCESS_KEY_SECRET and OSS_BUCKET_NAME)

class ChatRequest(BaseModel):
    messages: list[dict]

@app.post("/api/ai-assistant")
async def ai_assistant(req: ChatRequest):
    try:
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=30)) as session:
            async with session.post(
                AI_API_URL,
                headers={
                    "Authorization": f"Bearer {AI_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": "deepseek-v4-flash",
                    "messages": req.messages,
                    "temperature": 0.7,
                    "max_tokens": 4096,
                },
            ) as resp:
                data = await resp.json()
                reply = data.get("choices", [{}])[0].get("message", {}).get("content", "抱歉，我暂时无法回复。")
                return {"reply": reply}
    except Exception as e:
        return {"reply": f"AI服务暂时不可用，请稍后重试。"}

# ─── File Upload & Assets ───
def _oss_upload(oss_path: str, content: bytes, content_type: str = "application/octet-stream"):
    """Upload file to OSS, return public URL. Requires OSS_ACCESS_KEY_ID/SECRET."""
    if not OSS_UPLOAD_ENABLED:
        return None
    try:
        import oss2
        auth = oss2.Auth(OSS_ACCESS_KEY_ID, OSS_ACCESS_KEY_SECRET)
        bucket = oss2.Bucket(auth, OSS_ENDPOINT, OSS_BUCKET_NAME)
        bucket.put_object(oss_path, content, headers={"Content-Type": content_type})
        return f"{OSS_BUCKET_URL}/{oss_path}"
    except Exception as e:
        print(f"[OSS] Upload failed, fallback to local: {e}")
        return None

def _oss_delete(url: str):
    """Delete a file from OSS by its full URL. Silently ignores errors."""
    if not url or not OSS_UPLOAD_ENABLED:
        return
    # Extract object key from URL: remove bucket prefix
    prefix = f"{OSS_BUCKET_URL}/"
    if url.startswith(prefix):
        key = url[len(prefix):]
    else:
        return  # Not an OSS URL, skip
    try:
        import oss2
        auth = oss2.Auth(OSS_ACCESS_KEY_ID, OSS_ACCESS_KEY_SECRET)
        bucket = oss2.Bucket(auth, OSS_ENDPOINT, OSS_BUCKET_NAME)
        bucket.delete_object(key)
    except Exception as e:
        print(f"[OSS] Delete failed for {key}: {e}")

MAX_UPLOAD_SIZE = 100 * 1024 * 1024  # 100MB
MAX_IMAGE_SIZE = 20 * 1024 * 1024   # 20MB for images

@app.post("/api/upload")
async def upload_file(file: UploadFile = File(...), user=Depends(auth_user)):
    """上传文件到服务器（优先 OSS，否则本地存储）"""
    ext = os.path.splitext(file.filename or "file.bin")[1].lower()
    allowed = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".mp4", ".mov", ".avi", ".webm"}
    if ext not in allowed:
        raise HTTPException(400, "不支持的文件格式")
    # 文件大小限制
    is_video = ext in {".mp4", ".mov", ".avi", ".webm"}
    max_size = MAX_UPLOAD_SIZE if is_video else MAX_IMAGE_SIZE
    content = await file.read()
    if len(content) > max_size:
        limit_mb = max_size // (1024 * 1024)
        raise HTTPException(400, f"文件大小超过限制（{limit_mb}MB）")
    fid = uuid.uuid4().hex[:12]
    today = datetime.now().strftime("%Y%m")
    save_name = f"{fid}{ext}"
    content_type = file.content_type or "application/octet-stream"

    # 1) Try OSS upload first
    oss_path = f"uploads/user/{user['id']}/{today}/{save_name}"
    url = _oss_upload(oss_path, content, content_type)

    # 2) Always save locally as backup + for /uploads/ static serving
    folder = os.path.join(UPLOAD_DIR, "user", str(user["id"]), today)
    os.makedirs(folder, exist_ok=True)
    save_path = os.path.join(folder, save_name)
    with open(save_path, "wb") as f:
        f.write(content)

    # 3) If OSS not available, use local URL
    if not url:
        url = f"{UPLOAD_BASE_URL}/uploads/user/{user['id']}/{today}/{save_name}"

    # Record in assets table
    db = await aiosqlite.connect(DB_PATH)
    try:
        asset_id = f"ast_{fid}"
        await db.execute(
            "INSERT INTO assets (id,user_id,filename,filepath,filetype,filesize,source,folder) VALUES (?,?,?,?,?,?,?,?)",
            (asset_id, user["id"], file.filename, url, ext.replace(".", ""), len(content), "user_upload", None)
        )
        await db.commit()
    finally:
        await db.close()
    return R(data={"id": asset_id, "filename": file.filename, "url": url, "size": len(content)})

@app.get("/api/assets")
async def list_assets(source: str = "", page: int = 1, pageSize: int = 50, user=Depends(auth_user)):
    """获取用户的资产列表"""
    db = await aiosqlite.connect(DB_PATH); db.row_factory = aiosqlite.Row
    try:
        where = "WHERE user_id = ?"
        params = [user["id"]]
        if source:
            where += " AND source = ?"
            params.append(source)
        c = await db.execute(
            f"SELECT * FROM assets {where} ORDER BY created_at DESC LIMIT ? OFFSET ?",
            params + [pageSize, (page - 1) * pageSize]
        )
        rows = await c.fetchall()
        total_cur = await db.execute(f"SELECT COUNT(*) as c FROM assets {where}", params)
        total = (await total_cur.fetchone())["c"]
        return R(data={"list": [dict(r) for r in rows], "total": total, "page": page, "pageSize": pageSize})
    finally:
        await db.close()

# Mount uploads directory for static serving
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

if __name__ == "__main__":
    import uvicorn
    SERVER_HOST = os.environ.get("SERVER_HOST", "0.0.0.0")
    SERVER_PORT = int(os.environ.get("SERVER_PORT", "8000"))
    uvicorn.run(app, host=SERVER_HOST, port=SERVER_PORT)
