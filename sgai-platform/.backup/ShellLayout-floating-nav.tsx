"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MenuItem } from "@/types";
import { useAuth } from "@/lib/auth-context";
import { AuthProvider } from "@/lib/auth-context";
import ReminderTicker from "@/components/ReminderTicker";
import * as api from "@/lib/api";

/* ════════════ Menu Data ════════════ */
const navItems: (MenuItem & { section?: string })[] = [
  { id: "home", icon: "ri-home-4-line", label: "首页", href: "/", section: "nav" },
  { id: "assets", icon: "ri-folder-image-line", label: "资产管理", href: "/assets", section: "nav" },
  { id: "kling", icon: "ri-video-line", label: "可灵视频", href: "/kling", section: "tools" },
  { id: "jimeng", icon: "ri-movie-2-line", label: "即梦2.0", href: "/jimeng", section: "tools" },
  { id: "banana", icon: "ri-image-edit-line", label: "Banana作图", href: "/banana", section: "tools" },
  { id: "gpt-image", icon: "ri-openai-fill", label: "Image生成", href: "/gpt-image", section: "tools" },
  { id: "product-note", icon: "ri-article-line", label: "电商笔记", href: "/product-note", section: "tools" },
  { id: "design", icon: "ri-home-3-line", label: "装修设计", href: "/design", section: "tools" },
  { id: "wanxiang", icon: "ri-user-shared-line", label: "视频换人", href: "/wanxiang", section: "tools" },
  { id: "hotcopy", icon: "ri-fire-line", label: "爆款复刻", href: "/hotcopy", section: "tools" },
  { id: "video-sales", icon: "ri-live-line", label: "视频口播带货", href: "/video-sales", section: "tools" },
  { id: "inpaint", icon: "ri-edit-box-line", label: "局部编辑", href: "/inpaint", section: "more" },
  { id: "imitate", icon: "ri-image-edit-line", label: "一键仿图", href: "/imitate", section: "more" },
  { id: "handhold", icon: "ri-hand-heart-line", label: "手持产品", href: "/handhold", section: "more" },
  { id: "tryon", icon: "ri-t-shirt-line", label: "一键换装", href: "/tryon", section: "more" },
];

/* ════════════ Shell Layout ════════════ */
function ShellLayoutInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { loggedIn, user, loading, isAdmin, loginAction, logoutAction, refreshPoints } = useAuth();

  // Modal states
  const [loginOpen, setLoginOpen] = useState(false);
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [pointsOpen, setPointsOpen] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);

  // Login form
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginTab, setLoginTab] = useState<"code" | "password">("code");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  // Recharge
  const [rechargePkgs, setRechargePkgs] = useState<api.RechargePackage[]>([]);
  const [selectedPkg, setSelectedPkg] = useState(0);
  const [rechargeBusy, setRechargeBusy] = useState(false);
  const [rechargeError, setRechargeError] = useState("");

  // Points log
  const [pointsLog, setPointsLog] = useState<api.PointsLogEntry[]>([]);

  // Logout
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  // Theme
  const [lightMode, setLightMode] = useState(false);

  // Contact
  const [contactOpen, setContactOpen] = useState(false);

  // Floating nav
  const [navMoreOpen, setNavMoreOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  // Inject backdrop-filter styles (workaround for Turbopack not picking up CSS file changes)
  useEffect(() => {
    const style = document.createElement("style");
    style.id = "glass-inject";
    style.textContent = `
      .floating-nav{backdrop-filter:blur(20px) saturate(1.2)!important;-webkit-backdrop-filter:blur(20px) saturate(1.2)!important}
      .header-points,.user-btn{backdrop-filter:blur(12px)!important;-webkit-backdrop-filter:blur(12px)!important}
      .feature-card,.gallery-item{backdrop-filter:blur(8px)!important;-webkit-backdrop-filter:blur(8px)!important}
      .floating-nav-item .nav-tooltip{backdrop-filter:blur(14px)!important;-webkit-backdrop-filter:blur(14px)!important}
      .floating-nav-more{backdrop-filter:blur(14px)!important;-webkit-backdrop-filter:blur(14px)!important}
      .nav-user-dropdown,.user-dropdown{backdrop-filter:blur(20px)!important;-webkit-backdrop-filter:blur(20px)!important}
      .login-modal,.recharge-modal,.points-modal,.notice-modal,.notice-card,
      .deepseek-modal,.gallery-modal,.prompt-modal-content,.contact-popup,
      .logout-confirm-modal{backdrop-filter:blur(24px)!important;-webkit-backdrop-filter:blur(24px)!important}
      .grok-right{backdrop-filter:blur(24px)!important;-webkit-backdrop-filter:blur(24px)!important}
      .history-toggle-btn{backdrop-filter:blur(12px)!important;-webkit-backdrop-filter:blur(12px)!important}
    `;
    document.head.appendChild(style);
    return () => { const el = document.getElementById("glass-inject"); if (el) el.remove(); };
  }, []);

  // Init theme from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("lightMode") === "true";
    setLightMode(saved);
    document.documentElement.setAttribute("data-theme", saved ? "light" : "dark");
  }, []);

  const toggleTheme = () => {
    const next = !lightMode;
    setLightMode(next);
    localStorage.setItem("lightMode", String(next));
    document.documentElement.setAttribute("data-theme", next ? "light" : "dark");
  };

  // ═══ Notifications ═══
  const [notifications, setNotifications] = useState<api.Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [noticeUnreadIds, setNoticeUnreadIds] = useState<Set<number>>(new Set());
  const notifsLoaded = useRef(false);
  const readIdsRef = useRef<Set<number>>(new Set());

  // Popup state
  const [popupNotice, setPopupNotice] = useState<api.Notification | null>(null);
  const dismissedPopupRef = useRef<Set<number>>(new Set());
  const popupShownRef = useRef(false);

  // Init read & dismissed IDs from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('sgai_read_notice_ids');
      if (stored) readIdsRef.current = new Set(JSON.parse(stored));
    } catch {}
    try {
      const stored = localStorage.getItem('sgai_dismissed_popup_ids');
      if (stored) dismissedPopupRef.current = new Set(JSON.parse(stored));
    } catch {}
  }, []);

  function persistReadIds() {
    try { localStorage.setItem('sgai_read_notice_ids', JSON.stringify([...readIdsRef.current])); } catch {}
  }
  function persistDismissedPopups() {
    try { localStorage.setItem('sgai_dismissed_popup_ids', JSON.stringify([...dismissedPopupRef.current])); } catch {}
  }

  function dismissPopup() {
    if (popupNotice) {
      dismissedPopupRef.current.add(popupNotice.id);
      readIdsRef.current.add(popupNotice.id);
      persistDismissedPopups();
      persistReadIds();
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
    setPopupNotice(null);
  }

  // Load notifications
  useEffect(() => {
    if (!loggedIn) return;
    api.getNotifications().then((r) => {
      if (r.code === 0 && r.data) {
        setNotifications(r.data);
        setUnreadCount(r.data.filter((n) => !readIdsRef.current.has(n.id)).length);
        if (!popupShownRef.current && r.data.length > 0) {
          popupShownRef.current = true;
          const undismissed = r.data.filter((n: api.Notification) => !dismissedPopupRef.current.has(n.id));
          if (undismissed.length > 0) setPopupNotice(undismissed[0]);
        }
      }
    }).catch(() => {});
  }, [loggedIn]);

  async function openNoticePanel() {
    let list = notifications;
    if (list.length === 0) {
      const r = await api.getNotifications();
      if (r.code === 0 && r.data) { list = r.data; setNotifications(list); }
    }
    notifsLoaded.current = true;
    const unreadSnapshot = new Set<number>();
    for (const n of list) { if (!readIdsRef.current.has(n.id)) unreadSnapshot.add(n.id); }
    setNoticeUnreadIds(unreadSnapshot);
    setNoticeOpen(true);
  }

  function closeNoticePanel() {
    let changed = false;
    for (const n of notifications) {
      if (!readIdsRef.current.has(n.id)) { readIdsRef.current.add(n.id); changed = true; }
    }
    if (changed) { persistReadIds(); setUnreadCount(0); }
    setNoticeOpen(false);
  }

  useEffect(() => {
    if (pointsOpen && loggedIn) {
      api.getPointsLog(1, 20).then((r) => {
        if (r.code === 0 && r.data) setPointsLog(r.data.list);
      }).catch(() => {});
      api.getUserPoints().then((r) => {
        if (r.code === 0 && r.data) refreshPoints(r.data.points);
      }).catch(() => {});
    }
  }, [pointsOpen, loggedIn]);

  // Keyboard escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLoginOpen(false); setRechargeOpen(false);
        setPointsOpen(false); setNoticeOpen(false);
        setNavMoreOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Login handler
  const handleLogin = async () => {
    setLoginError(""); setLoginBusy(true);
    try {
      if (loginTab === "code") {
        if (!phone || !code) { setLoginError("请输入手机号和验证码"); return; }
        const r = await api.loginByCode(phone, code);
        if (r.code === 0 && r.data) {
          loginAction(r.data.token, r.data.user);
          setLoginOpen(false); setPhone(""); setCode("");
        }
      } else {
        if (!username || !password) { setLoginError("请输入用户名和密码"); return; }
        const r = await api.login(username, password);
        if (r.code === 0 && r.data) {
          loginAction(r.data.token, r.data.user);
          setLoginOpen(false); setUsername(""); setPassword("");
        }
      }
    } catch (e: any) { setLoginError(e.message || "登录失败"); }
    setLoginBusy(false);
  };

  // Recharge handler
  const handleRecharge = async () => {
    const pkg = rechargePkgs[selectedPkg];
    if (!pkg) return;
    setRechargeError(""); setRechargeBusy(true);
    try {
      const r = await api.createRechargeOrder(pkg.id);
      if (r.code === 0 && r.data) {
        refreshPoints(r.data.totalPoints);
        setRechargeOpen(false);
      } else { setRechargeError(r.message || "充值失败"); }
    } catch (e: any) { setRechargeError(e.message || "充值失败"); }
    setRechargeBusy(false);
  };

  const isHome = pathname === "/";

  // Filter items by visibility
  const visibleItems = navItems.filter((item) => item.id !== "assets" || isAdmin);

  return (
    <div className="shell">
      {/* ═══ Floating Nav ═══ */}
      <nav className="floating-nav" ref={navRef} style={{ backdropFilter: "blur(24px) saturate(1.3)", WebkitBackdropFilter: "blur(24px) saturate(1.3)" }}>
        {/* Logo at top of nav */}
        <Link href="/" className="floating-nav-logo" title="极灵AI">
          <img src="/images/logo.png" alt="极灵AI" />
        </Link>

        <div className="floating-nav-divider" />

        {/* Main nav items */}
        {visibleItems.filter(i => i.section === "nav").map((item) => {
          const isActive = item.id === "home" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.id}
              href={item.href}
              className={`floating-nav-item ${isActive ? "active" : ""}`}
              title={item.label}
            >
              <i className={item.icon}></i>
              <span className="nav-tooltip">{item.label}</span>
            </Link>
          );
        })}

        <div className="floating-nav-divider" />

        {/* Tool items (compact) */}
        {visibleItems.filter(i => i.section === "tools").map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.id}
              href={item.href}
              className={`floating-nav-item ${isActive ? "active" : ""}`}
              title={item.label}
            >
              <i className={item.icon}></i>
              <span className="nav-tooltip">{item.label}</span>
            </Link>
          );
        })}

        {/* More tools toggle */}
        <button
          className={`floating-nav-item ${navMoreOpen ? "active" : ""}`}
          type="button"
          title="更多工具"
          onClick={() => setNavMoreOpen(!navMoreOpen)}
        >
          <i className="ri-more-2-fill"></i>
          <span className="nav-tooltip">更多工具</span>
        </button>

        {navMoreOpen && (
          <div className="floating-nav-more">
            {visibleItems.filter(i => i.section === "more").map((item) => {
              const isActive = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className={`floating-nav-item ${isActive ? "active" : ""}`}
                  title={item.label}
                  onClick={() => setNavMoreOpen(false)}
                >
                  <i className={item.icon}></i>
                  <span className="nav-tooltip">{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}

        <div className="floating-nav-divider" />

        {/* User area at bottom */}
        {loggedIn && user ? (
          <div className="floating-nav-user">
            <button
              className="floating-nav-item"
              type="button"
              title={`${user.username} · ${user.points}积分`}
              onClick={() => setUserMenuOpen(!userMenuOpen)}
            >
              <span className="nav-avatar">{user.username[0]}</span>
              <span className="nav-tooltip">{user.username}</span>
            </button>
            {userMenuOpen && (
              <div className="nav-user-dropdown">
                <div className="nav-user-info">
                  {user.username}
                  <span className="nav-user-points">{user.points} 积分</span>
                </div>
                <button className="nav-user-logout" type="button" onClick={() => { setUserMenuOpen(false); setConfirmLogout(true); }}>
                  <i className="ri-logout-box-line"></i> 退出登录
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            className="floating-nav-item"
            type="button"
            title="登录"
            onClick={() => setLoginOpen(true)}
          >
            <i className="ri-user-3-line"></i>
            <span className="nav-tooltip">登录</span>
          </button>
        )}

        {/* Settings buttons at very bottom */}
        <button className="floating-nav-item" type="button" title="通知" onClick={openNoticePanel}>
          <i className="ri-notification-3-line"></i>
          {unreadCount > 0 && <span className="nav-badge">{unreadCount > 99 ? "99+" : unreadCount}</span>}
          <span className="nav-tooltip">通知{unreadCount > 0 ? ` (${unreadCount})` : ""}</span>
        </button>
        <button className="floating-nav-item" type="button" title={lightMode ? "暗黑模式" : "浅色模式"} onClick={toggleTheme}>
          <i className={lightMode ? "ri-moon-line" : "ri-sun-line"}></i>
          <span className="nav-tooltip">{lightMode ? "暗黑模式" : "浅色模式"}</span>
        </button>
      </nav>

      {/* ═══ Header (minimal, right side) ═══ */}
      <header className="header-minimal">
        <div className="header-minimal-left">
          <ReminderTicker />
        </div>
        <div className="header-minimal-right">
          <button className="header-points" type="button" onClick={() => setPointsOpen(true)}>
            <i className="ri-wallet-3-line"></i>
            {loggedIn && user ? `${user.points} 积分` : "-- 积分"}
          </button>
          <button className="header-recharge-btn" type="button" onClick={() => setRechargeOpen(true)}>
            <i className="ri-flashlight-line"></i> 充值
          </button>
          <div className="floating-contact">
            <div className="contact-trigger" onClick={() => setContactOpen(true)}>
              <i className="ri-customer-service-2-line"></i>
            </div>
          </div>
        </div>
      </header>

      {/* ═══ Main Content ═══ */}
      <main className="main-content">
        <div className={isHome ? "home-main" : "route-page"}>{children}</div>
      </main>

      {/* ═══ Login Modal ═══ */}
      {loginOpen && (
        <div className="modal-overlay" onClick={() => setLoginOpen(false)}>
          <div className="login-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setLoginOpen(false)} type="button">
              <i className="ri-close-line"></i>
            </button>
            <div className="login-modal-header">
              <h3>登录极灵AI</h3>
              <p>{loginTab === "code" ? "使用手机号快速登录" : "使用账号密码登录"}</p>
            </div>
            <div className="login-form">
              <div className="model-tabs" style={{ marginBottom: 16 }}>
                <button className={`model-tab ${loginTab === "code" ? "active" : ""}`} type="button" onClick={() => setLoginTab("code")}>验证码登录</button>
                <button className={`model-tab ${loginTab === "password" ? "active" : ""}`} type="button" onClick={() => setLoginTab("password")}>密码登录</button>
              </div>
              {loginTab === "code" ? (
                <>
                  <div className="input-group">
                    <i className="ri-smartphone-line"></i>
                    <input type="tel" placeholder="请输入手机号" maxLength={11} value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                  <div className="input-group">
                    <i className="ri-lock-password-line"></i>
                    <input type="text" placeholder="请输入验证码" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
                    <button className="send-code-btn" type="button" onClick={async () => { if (phone) { await api.sendCode(phone); alert("验证码已发送（模拟：输入任意6位数字即可）"); } }}>获取验证码</button>
                  </div>
                </>
              ) : (
                <>
                  <div className="input-group">
                    <i className="ri-user-3-line"></i>
                    <input type="text" placeholder="请输入用户名" value={username} onChange={(e) => setUsername(e.target.value)} />
                  </div>
                  <div className="input-group">
                    <i className="ri-lock-password-line"></i>
                    <input type="password" placeholder="请输入密码" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") handleLogin(); }} />
                  </div>
                </>
              )}
              {loginError && <p style={{ color: "#ef4444", fontSize: 13, marginBottom: 8 }}>{loginError}</p>}
              <button className="login-submit-btn" type="button" onClick={handleLogin} disabled={loginBusy}>
                {loginBusy ? "登录中..." : "登录"}
              </button>
              <p className="login-agreement">登录即表示同意 <a href="#">《用户协议》</a> 和 <a href="#">《隐私政策》</a></p>
            </div>
          </div>
        </div>
      )}

      {/* ═══ Recharge Modal ═══ */}
      {rechargeOpen && (
        <div className="modal-overlay" onClick={() => setRechargeOpen(false)}>
          <div className="recharge-modal" onClick={(e) => e.stopPropagation()}>
            <button className="recharge-modal-close" onClick={() => setRechargeOpen(false)} type="button"><i className="ri-close-line"></i></button>
            <div className="recharge-modal-header">
              <div className="recharge-modal-icon"><i className="ri-flashlight-line"></i></div>
              <h3>充值中心</h3>
              <p>选择套餐，快速充值积分</p>
            </div>
            <div className="recharge-packages">
              {(rechargePkgs.length > 0 ? rechargePkgs : [
                { id: 0, points: 100, price: 10, gift_points: 0 },
                { id: 0, points: 500, price: 50, gift_points: 50 },
                { id: 0, points: 1000, price: 100, gift_points: 200 },
                { id: 0, points: 3000, price: 300, gift_points: 900 },
              ]).map((pkg, i) => (
                <button key={i} className={`recharge-pkg ${selectedPkg === i ? "selected" : ""}`} type="button" onClick={() => setSelectedPkg(i)}>
                  <div className="pkg-info">
                    <span className="pkg-points">{pkg.points} 积分</span>
                    {pkg.gift_points > 0 && <span className="pkg-gift">送 {pkg.gift_points} 积分</span>}
                  </div>
                  <span className="pkg-price">¥{pkg.price}</span>
                </button>
              ))}
            </div>
            {rechargeError && <p style={{ color: "#ef4444", fontSize: 13, textAlign: "center", marginBottom: 8 }}>{rechargeError}</p>}
            <button className="recharge-pay-btn" type="button" onClick={handleRecharge} disabled={rechargeBusy || !loggedIn}>
              {rechargeBusy ? "处理中..." : !loggedIn ? "请先登录" : "立即支付"}
            </button>
          </div>
        </div>
      )}

      {/* ═══ Points Modal ═══ */}
      {pointsOpen && (
        <div className="modal-overlay" onClick={() => setPointsOpen(false)}>
          <div className="points-modal" onClick={(e) => e.stopPropagation()}>
            <div className="points-modal-header">
              <h3>我的积分</h3>
              <button className="points-modal-close" onClick={() => setPointsOpen(false)} type="button"><i className="ri-close-line"></i></button>
            </div>
            <div className="points-modal-body">
              <div className="points-balance">
                <span className="points-num">{loggedIn && user ? user.points.toLocaleString() : "--"}</span>
                <span className="points-label">可用积分</span>
              </div>
              <div className="points-log-header"><h4>积分明细</h4></div>
              <div className="points-log-list">
                {loggedIn && pointsLog.length > 0 ? pointsLog.map((log, i) => (
                  <div key={i} className="points-log-item">
                    <div>
                      <span className="points-log-title">{log.action}</span>
                      <span className="points-log-time">{log.created_at?.slice(0, 10)}</span>
                    </div>
                    <span className={`points-log-pts ${log.points_change >= 0 ? "plus" : "minus"}`}>
                      {log.points_change >= 0 ? `+${log.points_change}` : `${log.points_change}`}
                    </span>
                  </div>
                )) : (<p className="empty-state-text">{loggedIn ? "暂无积分记录" : "请先登录查看积分"}</p>)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══ Notice Modal ═══ */}
      {noticeOpen && (
        <div className="modal-overlay" onClick={closeNoticePanel}>
          <div className="notice-modal" onClick={(e) => e.stopPropagation()}>
            <button className="notice-modal-close" onClick={closeNoticePanel} type="button"><i className="ri-close-line"></i></button>
            <div className="notice-modal-header"><h3>通知公告</h3></div>
            <div className="notice-list">
              {notifications.length > 0 ? notifications.map((n) => {
                const isUnread = noticeUnreadIds.has(n.id);
                return (
                  <div key={n.id} className={`notice-list-item ${isUnread ? 'unread' : ''}`}>
                    <b>{n.title}{isUnread && <span className="notice-unread-dot"></span>}</b>
                    <span className="notice-time">{n.created_at?.slice(0, 10)}</span>
                    <p>{n.content}</p>
                  </div>
                );
              }) : (<p className="empty-state-text">暂无通知</p>)}
            </div>
          </div>
        </div>
      )}

      {/* ═══ Popup Notice ═══ */}
      {popupNotice && (
        <div className="notice-overlay">
          <div className="notice-card">
            <div className="notice-card-glow" />
            <div className="notice-card-icon"><i className="ri-notification-3-line"></i></div>
            <h3 className="notice-card-title">{popupNotice.title}</h3>
            <p className="notice-card-content">{popupNotice.content}</p>
            <button className="notice-card-btn" type="button" onClick={dismissPopup}>我知道了</button>
          </div>
        </div>
      )}

      {/* ═══ Logout Confirm ═══ */}
      {confirmLogout && (
        <div className="modal-overlay" onClick={() => setConfirmLogout(false)}>
          <div className="logout-confirm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="logout-confirm-icon"><i className="ri-logout-box-line"></i></div>
            <h3>确认退出登录</h3>
            <p>退出后需要重新登录才能使用各项功能</p>
            <div className="logout-confirm-actions">
              <button className="logout-cancel-btn" type="button" onClick={() => setConfirmLogout(false)}>取消</button>
              <button className="logout-confirm-btn" type="button" onClick={() => { setConfirmLogout(false); logoutAction(); }}>确认退出</button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ Contact Popup ═══ */}
      {contactOpen && (
        <div className="modal-overlay" onClick={() => setContactOpen(false)}>
          <div className="contact-popup" onClick={(e) => e.stopPropagation()}>
            <button className="contact-popup-close" type="button" onClick={() => setContactOpen(false)}><i className="ri-close-line"></i></button>
            <div className="contact-popup-icon"><i className="ri-customer-service-2-line"></i></div>
            <h3>联系我们</h3>
            <p>遇到问题？随时联系</p>
            <div className="contact-popup-qr">
              <div className="qr-placeholder"><i className="ri-wechat-line"></i></div>
              <span>扫码添加微信</span>
            </div>
            <button className="contact-popup-btn" type="button">立即咨询</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ShellLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <ShellLayoutInner>{children}</ShellLayoutInner>
    </AuthProvider>
  );
}
