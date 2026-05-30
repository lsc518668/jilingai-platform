# -*- coding: utf-8 -*-
"""Setup script - builds Chinese via chr() to avoid terminal encoding issues"""
import asyncio, aiosqlite, hashlib, os, sys

BASE = os.path.dirname(os.path.abspath(__file__))
DB = os.path.join(BASE, "data", "sgai.db")

def hp(pw):
    return hashlib.sha256(pw.encode("utf-8")).hexdigest()

# Build Chinese strings from Unicode codepoints
UNAME = chr(0x963f) + chr(0x62c9) + chr(0x4e01)  # 阿拉丁

NOTICES = [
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

async def main():
    os.makedirs(os.path.dirname(DB), exist_ok=True)
    if os.path.exists(DB):
        os.remove(DB)
    db = await aiosqlite.connect(DB)
    db.row_factory = aiosqlite.Row
    await db.execute("PRAGMA journal_mode=WAL")
    await db.execute("PRAGMA foreign_keys=ON")

    await db.executescript("""
        CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, phone TEXT, points INTEGER DEFAULT 1000, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, content TEXT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE recharge_packages (id INTEGER PRIMARY KEY AUTOINCREMENT, points INTEGER NOT NULL, price REAL NOT NULL, gift_points INTEGER DEFAULT 0);
        CREATE TABLE recharge_orders (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, package_id INTEGER NOT NULL, points INTEGER NOT NULL, price REAL NOT NULL, status TEXT DEFAULT 'pending', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id));
        CREATE TABLE points_log (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, action TEXT NOT NULL, points_change INTEGER NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id));
        CREATE TABLE task_history (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, tool TEXT NOT NULL, params TEXT, status TEXT DEFAULT 'processing', result_url TEXT, result_files TEXT, points_cost INTEGER DEFAULT 0, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id));
        CREATE TABLE assets (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, filename TEXT NOT NULL, filepath TEXT NOT NULL, filetype TEXT, filesize INTEGER DEFAULT 0, source TEXT DEFAULT 'user_upload', folder TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id));
        CREATE TABLE asset_folders (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, name TEXT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id));
    """)

    await db.execute("INSERT INTO users (username, password_hash, phone, points) VALUES (?, ?, ?, ?)", (UNAME, hp("lms123456"), "13800138000", 1000))
    await db.executemany("INSERT INTO recharge_packages (points, price, gift_points) VALUES (?, ?, ?)", [(100, 10, 0), (500, 50, 50), (1000, 100, 200), (3000, 300, 900)])
    await db.executemany("INSERT INTO notifications (title, content) VALUES (?, ?)", NOTICES)
    await db.commit()

    c = await db.execute("SELECT username, points FROM users WHERE id=1")
    row = await c.fetchone()
    print(f"User: {row['username']}, Points: {row['points']}")
    print(f"User repr: {repr(row['username'])}")
    await db.close()

if __name__ == "__main__":
    asyncio.run(main())
