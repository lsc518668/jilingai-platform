# 代码审查报告：sgai-platform（极灵AI）

> **审查日期**：2026-05-30  
> **审查范围**：sgai-platform（Next.js 前端）、sgai-platform-admin（Vite 管理后台）、sgai-platform-server（Python FastAPI 后端）  
> **审查维度**：安全、性能、正确性、可维护性

---

## 一、项目概览


| 项目                   | 技术栈                                    | 文件数     | 核心语言           |
| -------------------- | -------------------------------------- | ------- | -------------- |
| sgai-platform        | Next.js 16 + React 19 + Tailwind CSS 4 | 34+ 源文件 | TypeScript/TSX |
| sgai-platform-admin  | Vite 8 + React 19 + Tailwind CSS 4     | 4 源文件   | JSX            |
| sgai-platform-server | FastAPI + aiosqlite + aiohttp          | 17+ 源文件 | Python         |


**整体结论**：三个项目构成了一个功能完整的 AI 创作平台，功能覆盖 14 种 AI 生成工具、用户积分系统、管理后台、提示词广场等。但存在多项**高危安全漏洞**和大量代码质量问题，建议在公开部署前优先修复关键安全问题。

---

## 二、🔴 关键问题（Critical Issues）

### C1. 硬编码密钥暴露在源代码中

**文件**：`server.py`（行 868-874, 1121-1126）和 `app/config.py`

多处 API 密钥和凭证硬编码在源代码中：

```python
# server.py 行 868-874
AI_API_KEY = "sk-xxxxxxxxxxxx"      # DeepSeek（已移除真实密钥）
BAILIAN_API_KEY = "sk-xxxxxxxxxxxx"   # 百炼（已移除真实密钥）
OCTOPUS_API_KEY = "sk-xxxxxxxxxxxx"  # 章鱼哥（已移除真实密钥）

# server.py 行 1121-1126
OSS_ACCESS_KEY_ID = "LTAI5txxxxxxxxxxxxxxx"
OSS_ACCESS_KEY_SECRET = "xxxxxxxxxxxxxxxxxxxxxxxxxx"

# app/config.py 行 9
SECRET_KEY = "sgai-platform-secret-key-2026"
```

**影响**：任何人获取源代码即可免费使用 API 额度、访问 OSS、伪造 JWT Token。**必须立即轮换所有这些密钥**，并移入环境变量或密钥管理服务。

**修复建议**：

```python
import os
AI_API_KEY = os.environ.get("AI_API_KEY", "")
OCTOPUS_API_KEY = os.environ.get("OCTOPUS_API_KEY", "")
SECRET_KEY = os.environ.get("SECRET_KEY")  # 未设置则启动报错
```

---

### C2. 密码哈希使用无盐 SHA256

**文件**：`server.py`（行 63, 161）, `app/database.py`（行 8-13）

```python
# 当前实现 - 不安全
hashlib.sha256(password.encode()).hexdigest()

# 初始管理员密码
("admin", hashlib.sha256("123456".encode()).hexdigest(), ...)
```

**影响**：

- 无盐哈希 → 彩虹表攻击
- 单次 SHA256 → GPU 暴力破解极快
- 相同密码产生相同哈希

**修复建议**：使用 `bcrypt` 或 `passlib`：

```python
import bcrypt

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def verify_password(password: str, hash_val: str) -> bool:
    return bcrypt.checkpw(password.encode(), hash_val.encode())
```

---

### C3. 硬编码默认凭据

**文件**：`server.py`（行 63-64, 184-186）

```python
# 默认管理员
("admin", hashlib.sha256("123456".encode()).hexdigest(), ..., "admin")

# 验证码自动注册
("用户" + phone[-4:], hashlib.sha256("default123".encode()).hexdigest(), phone)
```

**影响**：

- 使用弱密码 `123456` 的管理员账户在首次部署时自动创建
- 验证码登录实际无验证（"输入任意6位数字即可"）
- 自动注册用户使用统一硬编码密码 `default123`

---

### C4. 登录无频率限制（暴力破解风险）

**文件**：`server.py`（行 154-165）

`/api/auth/login` 端点无任何速率限制。攻击者可对所有用户进行无限次暴力破解。

**修复建议**：使用 `slowapi` 或中间件添加速率限制：

```python
from slowapi import Limiter
limiter = Limiter(key_func=lambda: "global")

@app.post("/api/auth/login")
@limiter.limit("5/minute")
async def login(req: LoginReq):
    ...
```

---

### C5. Token 存储在 localStorage（XSS 风险）

**文件**：`src/lib/api.ts`（行 7, 11-12）, `src/lib/auth-context.tsx`（行 39）

```typescript
// 使用 localStorage 存储 JWT Token
localStorage.setItem("token", token);
localStorage.setItem("user", JSON.stringify(user));
```

**影响**：任何 XSS 注入即可窃取 Token，导致账户接管。应用程序无 CSP 头限制。

**修复建议**：

- 使用 `httpOnly` Cookie 存储 Token
- 添加 Content-Security-Policy 头
- 后端设置 Cookie：`response.set_cookie(key="token", value=token, httponly=True, secure=True, samesite="lax")`

---

## 三、🟡 高风险问题（High Severity）

### H1. SQL 注入风险（部分可控）

**文件**：`server.py`（行 296, 299, 593, 599, 657-663）

```python
# 使用 f-string 拼接表名（虽然有白名单校验，但风险仍然存在）
c = await db.execute(f"SELECT COUNT(*) as total FROM gallery {where_sql}", params)
c = await db.execute(f"SELECT COUNT(*) as c FROM {t}")
```

`/api/admin/{table}` 端点虽有白名单 `allowed = ["users",...]`，但 `/api/admin/stats` 的 `for t in tables` 循环中直接使用 f-string 拼入表名，如果 `tables` 列表被污染则有注入可能。

**修复建议**：对表名进行额外转义或使用 ORM。

---

### H2. 积分解除竞争条件

**文件**：`server.py`（行 430-460）

```python
# 查询积分
c = await db.execute("SELECT points FROM users WHERE id=?", (user_id,))
row = await c.fetchone()
if not row or row["points"] < cost: raise Exception("积分不足")
# 扣减积分 — 与查询之间有竞态窗口
await db.execute("UPDATE users SET points=points-? WHERE id=?", (cost, user_id))
```

**影响**：并发请求可能导致积分透支。

**修复建议**：使用原子操作：

```python
await db.execute(
    "UPDATE users SET points = points - ? WHERE id = ? AND points >= ?",
    (cost, user_id, cost)
)
if cursor.rowcount == 0:
    raise Exception("积分不足")
```

---

### H3. `datetime.utcnow()` 已弃用

**文件**：`server.py`（行 120）, `app/services/auth.py`（行 10）, `server.log`（行 6-7, 179-180）

```
DeprecationWarning: datetime.datetime.utcnow() is deprecated and scheduled for removal
```

**修复**：替换为 `datetime.now(datetime.UTC)`。

---

### H4. 文件上传无大小限制

**文件**：`server.py`（行 1188-1227）

```python
async def upload_file(file: UploadFile = File(...), user=Depends(auth_user)):
    content = await file.read()  # 无大小限制
```

**修复建议**：添加文件大小验证和上传频率限制。

---

## 四、🟠 中等问题（Medium Severity）

### M1. 每次请求打开新数据库连接

**文件**：`server.py`（所有 API 端点）

每个端点都直接调用 `aiosqlite.connect(DB_PATH)`，无连接池或复用。在高并发下会导致大量 I/O 开销和连接数问题。

**修复建议**：使用 FastAPI 的依赖注入 + 连接池：

```python
async def get_db():
    db = await aiosqlite.connect(DB_PATH)
    db.row_factory = aiosqlite.Row
    try:
        yield db
    finally:
        await db.close()
```

---

### M2. 无缓存机制

**文件**：`server.py`（行 254-260, 285-301）

通知列表、画廊列表、Banner 数据每次请求都查询数据库。这些数据变化频率很低。

**修复建议**：添加应用层缓存（TTL 1-5 分钟）或使用 `Cache-Control` 头。

---

### M3. 前端 API 基础 URL 硬编码

**文件**：`src/lib/api.ts`（行 3）, `src/lib/auth-context.tsx`（行 46）

```typescript
const API_BASE = "http://localhost:8000";
```

**修复建议**：使用环境变量 `process.env.NEXT_PUBLIC_API_BASE`。

---

### M4. Galaxy 种子数据硬编码

**文件**：`server.py`（行 87-113）

24 条画廊种子数据全部硬编码在代码中，包含大量 OSS URL。应迁移到配置文件或数据库 seed 文件。

---

## 五、🟢 代码质量建议（Code Quality）

### Q1. 单体 server.py（1256 行）

`server.py` 是巨型单体文件，混合了：配置、数据库初始化、认证、14 个工具路由、管理后台、AI 代理、文件上传、OSS 操作。

**建议**：按功能模块拆分：

```
app/
├── config.py
├── database.py
├── auth.py
├── routers/
│   ├── tools.py, admin.py, gallery.py, user.py, upload.py
├── services/
│   ├── ai_simulator.py, octopus.py, wukong.py, oss.py
```

---

### Q2. 前端 ShellLayout.tsx 过于庞大（577 行）

混合了侧边栏、顶栏、登录弹窗、充值弹窗、积分弹窗、通知弹窗、联系弹窗、退出确认弹窗等。

**建议**：每个弹窗拆分为独立组件。

---

### Q3. 管理后台 App.jsx 过于庞大（700+ 行）

单文件包含：登录、仪表盘、API 文档、数据表格、详情弹窗、积分充值弹窗、通知发布弹窗、画廊 CRUD、温馨提醒编辑、章鱼哥/悟空 API 文档。

**建议**：拆分为独立页面组件。

---

### Q4. 无自动化测试

三个项目均无测试文件。对于涉及积分、支付、文件上传的系统，必须有单元测试覆盖。

---

### Q5. 前端无错误边界

除 `ShellLayout.tsx` 的 try-catch 外，无 React Error Boundary。任何组件崩溃会导致整个应用白屏。

---

### Q6. TypeScript `any` 类型滥用

多个文件中使用 `any` 类型忽略类型检查：

```typescript
} catch (e: any) { ... }
const r = await api.generateTask(toolName, params);  // params: Record<string, unknown>
```

---

### Q7. 重复代码：双份路由器实现

`server.py` 有独立的工具路由生成（行 542-563），`app/routers/tools.py` 也有几乎相同的路由定义。两者存在但 server.py 使用自己的版本。

---

## 六、✅ 正面评价

1. **整体架构合理** — AI 创作平台功能闭环完整，从注册、积分、生成、结果展示、历史记录到管理后台链路清晰
2. **UI 设计精良** — 前端页面和组件设计规范，暗色主题支持良好
3. **WAL 模式 + 外键约束** — SQLite 使用了性能较好的 WAL 模式和 PRAGMA foreign_keys
4. **参数化查询** — 大部分 SQL 查询使用了正确的参数化查询而非拼接
5. **异步后台任务** — 使用 `asyncio.create_task` 异步处理 AI 生成（虽然需要更好的错误处理）
6. **OSS 持久化** — 悟空/章鱼哥视频结果会自动下载并上传到 OSS，避免临时链接失效
7. **管理员操作日志** — 温馨提醒编辑有历史记录
8. **CORS 配置合理** — 限制了允许的来源域名
9. **文件格式白名单** — 上传接口有文件扩展名校验
10. **Tailwind CSS v4** — 使用了最新的 CSS 框架
11. **remixicon** — 图标统一美观

---

## 七、修复优先级建议


| 优先级   | 问题编号  | 描述                       | 预估工时 |
| ----- | ----- | ------------------------ | ---- |
| 🔴 P0 | C1    | 硬编码 API 密钥轮换 + 环境变量化     | 2h   |
| 🔴 P0 | C2    | 密码哈希改用 bcrypt            | 2h   |
| 🔴 P0 | C3    | 移除默认凭据 / 部署时强制修改         | 1h   |
| 🔴 P0 | C4    | 添加登录频率限制                 | 2h   |
| 🟡 P1 | H2    | 积分解除竞争条件                 | 1h   |
| 🟡 P1 | C5    | Token 改用 httpOnly Cookie | 3h   |
| 🟡 P1 | H1    | SQL 注入风险加固               | 1h   |
| 🟡 P1 | H3    | datetime.utcnow() 迁移     | 0.5h |
| 🟡 P1 | H4    | 文件上传大小限制                 | 0.5h |
| 🟠 P2 | M1    | 数据库连接优化                  | 2h   |
| 🟠 P2 | M2    | 添加缓存层                    | 3h   |
| 🟢 P3 | Q1-Q3 | 代码拆分重构                   | 8h   |
| 🟢 P3 | Q4    | 添加测试                     | 16h+ |


---

## 八、附录：文件清单

### sgai-platform（前端）


| 文件                                    | 行数       | 主要问题                            |
| ------------------------------------- | -------- | ------------------------------- |
| `src/lib/api.ts`                      | 247      | Token localStorage，硬编码 API_BASE |
| `src/lib/auth-context.tsx`            | 107      | Token localStorage，无刷新令牌        |
| `src/components/ShellLayout.tsx`      | 577      | 单体组件，职责过多                       |
| `src/components/shared/UploadBox.tsx` | 92       | 无文件类型/大小限制                      |
| `src/app/layout.tsx`                  | 27       | 无 CSP 头                         |
| `src/app/page.tsx`                    | 12       | ✅ 简洁                            |
| 其他页面（14个）                             | ~100 行/个 | 结构一致，代码复用                       |


### sgai-platform-admin（管理后台）


| 文件               | 行数    | 主要问题          |
| ---------------- | ----- | ------------- |
| `src/App.jsx`    | ~700+ | 单体组件，无拆分      |
| `src/main.jsx`   | 11    | ✅ 简洁          |
| `vite.config.js` | 17    | ✅ 配置合理        |
| `src/index.css`  | 42    | ✅ 设计 token 规范 |


### sgai-platform-server（后端）


| 文件                           | 行数   | 主要问题                         |
| ---------------------------- | ---- | ---------------------------- |
| `server.py`                  | 1256 | 单体，密钥暴露，无盐哈希                 |
| `app/config.py`              | 33   | 硬编码 SECRET_KEY 和 POINTS_COST |
| `app/database.py`            | 149  | 无盐 SHA256，硬编码初始数据            |
| `app/services/auth.py`       | 31   | utcnow() 弃用                  |
| `app/routers/tools.py`       | 248  | 与 server.py 路由重复             |
| `app/services/task_queue.py` | 108  | 模拟实现，与 server.py 重复          |
| `setup_db.py`                | 未详查  | 初始化脚本                        |


---

**审查总结**：项目功能完整、设计良好，但存在 **5 个关键安全漏洞**和若干性能/架构问题。建议优先处理 P0 级别的安全修复后再公开部署。

> 审查工具：手动审查 + 自动化代理  
> 审查人：牛马AI Code Review Agent

