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
  { id: "banana", icon: "ri-image-edit-line", label: "Banana作图", href: "/banana", section: "image" },
  { id: "gpt-image", icon: "ri-openai-fill", label: "Image生成", href: "/gpt-image", section: "image" },
  { id: "product-note", icon: "ri-article-line", label: "电商笔记", href: "/product-note", section: "image" },
  { id: "design", icon: "ri-home-3-line", label: "装修设计", href: "/design", section: "image" },
  { id: "kling", icon: "ri-video-line", label: "可灵视频", href: "/kling", section: "video" },
  { id: "jimeng", icon: "ri-movie-2-line", label: "即梦2.0", href: "/jimeng", section: "video" },
  { id: "hotcopy", icon: "ri-fire-line", label: "爆款复刻", href: "/hotcopy", section: "video" },
  { id: "wanxiang", icon: "ri-user-shared-line", label: "视频换人", href: "/wanxiang", section: "video" },
  { id: "video-sales", icon: "ri-live-line", label: "视频口播带货", href: "/video-sales", section: "video" },
  { id: "inpaint", icon: "ri-edit-box-line", label: "局部编辑", href: "/inpaint", section: "more" },
  { id: "imitate", icon: "ri-image-edit-line", label: "一键仿图", href: "/imitate", section: "more" },
  { id: "handhold", icon: "ri-hand-heart-line", label: "手持产品", href: "/handhold", section: "more" },
  { id: "tryon", icon: "ri-t-shirt-line", label: "一键换装", href: "/tryon", section: "more" },
];

/* ════════════ Shell Layout ════════════ */
function ShellLayoutInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { loggedIn, user, loading, isAdmin, loginAction, logoutAction, refreshPoints } = useAuth();

  // Sidebar
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return localStorage.getItem("sgai_sidebar_collapsed") === "true"; } catch { return false; }
  });

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("sgai_sidebar_collapsed", String(next));
      return next;
    });
  };

  // Modal states
  const [loginOpen, setLoginOpen] = useState(false);
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [pointsOpen, setPointsOpen] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);

  // Login form
  const [email, setEmail] = useState("");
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

  // Forgot password
  const [showForgot, setShowForgot] = useState(false);
  const [forgotStep, setForgotStep] = useState<"email" | "code" | "done">("email");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotCode, setForgotCode] = useState("");
  const [forgotNewPw, setForgotNewPw] = useState("");
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotMsg, setForgotMsg] = useState("");
  const [forgotSending, setForgotSending] = useState(false);

  // Personal center & Change password
  const [profileOpen, setProfileOpen] = useState(false);
  const [changePwOpen, setChangePwOpen] = useState(false);
  const [changePwStep, setChangePwStep] = useState<"code" | "password">("code");
  const [changePwCode, setChangePwCode] = useState("");
  const [changePwNewPw, setChangePwNewPw] = useState("");
  const [changePwBusy, setChangePwBusy] = useState(false);
  const [changePwMsg, setChangePwMsg] = useState("");
  const [changePwSending, setChangePwSending] = useState(false);

  // 60s countdown for send code (per context: login / forgot / change-pw)
  const [loginCooldown, setLoginCooldown] = useState(0);
  const loginCooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startLoginCooldown = useCallback(() => {
    setLoginCooldown(60);
    if (loginCooldownRef.current) clearInterval(loginCooldownRef.current);
    loginCooldownRef.current = setInterval(() => setLoginCooldown((p) => p <= 1 ? 0 : p - 1), 1000);
  }, []);
  useEffect(() => { if (loginCooldown === 0 && loginCooldownRef.current) clearInterval(loginCooldownRef.current); }, [loginCooldown]);

  const [forgotCooldown, setForgotCooldown] = useState(0);
  const forgotCooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startForgotCooldown = useCallback(() => {
    setForgotCooldown(60);
    if (forgotCooldownRef.current) clearInterval(forgotCooldownRef.current);
    forgotCooldownRef.current = setInterval(() => setForgotCooldown((p) => p <= 1 ? 0 : p - 1), 1000);
  }, []);
  useEffect(() => { if (forgotCooldown === 0 && forgotCooldownRef.current) clearInterval(forgotCooldownRef.current); }, [forgotCooldown]);

  const [changePwCooldown, setChangePwCooldown] = useState(0);
  const changePwCooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startChangePwCooldown = useCallback(() => {
    setChangePwCooldown(60);
    if (changePwCooldownRef.current) clearInterval(changePwCooldownRef.current);
    changePwCooldownRef.current = setInterval(() => setChangePwCooldown((p) => p <= 1 ? 0 : p - 1), 1000);
  }, []);
  useEffect(() => { if (changePwCooldown === 0 && changePwCooldownRef.current) clearInterval(changePwCooldownRef.current); }, [changePwCooldown]);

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
        setUserMenuOpen(false);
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
        if (!email || !code) { setLoginError("请输入邮箱和验证码"); return; }
        const r = await api.loginByCode(email, code);
        if (r.code === 0 && r.data) {
          loginAction(r.data.token, r.data.user);
          setLoginOpen(false); setEmail(""); setCode("");
        }
      } else {
        if (!username || !password) { setLoginError("请输入用户名和密码"); return; }
        const r = await api.login(username, password);
        if (r.code === 0 && r.data) {
          loginAction(r.data.token, r.data.user);
          setLoginOpen(false); setUsername(""); setPassword("");
        }
      }
    } catch (e: unknown) { setLoginError(e instanceof Error ? e.message : "登录失败"); }
    setLoginBusy(false);
  };

  // Forgot password handlers
  const handleForgotSend = async () => {
    if (!forgotEmail) { setForgotMsg("请输入邮箱"); return; }
    setForgotSending(true); setForgotMsg("");
    try {
      await api.sendCode(forgotEmail);
      setForgotMsg("验证码已发送，请查收邮箱");
      setForgotStep("code");
    } catch (e: unknown) { setForgotMsg(e instanceof Error ? e.message : "发送失败"); }
    setForgotSending(false);
  };

  const handleForgotReset = async () => {
    if (!forgotCode) { setForgotMsg("请输入验证码"); return; }
    if (!forgotNewPw || forgotNewPw.length < 6) { setForgotMsg("密码至少6位"); return; }
    setForgotBusy(true); setForgotMsg("");
    try {
      const r = await api.resetPassword(forgotEmail, forgotCode, forgotNewPw);
      if (r.code === 0) {
        setForgotMsg("密码重置成功！"); setForgotStep("done");
      } else { setForgotMsg(r.message || "重置失败"); }
    } catch (e: unknown) { setForgotMsg(e instanceof Error ? e.message : "重置失败"); }
    setForgotBusy(false);
  };

  const openForgotPassword = () => {
    setShowForgot(true);
    setForgotStep("email");
    setForgotEmail(email || ""); // 如果在邮箱登录页已输入邮箱，预填
    setForgotCode("");
    setForgotNewPw("");
    setForgotMsg("");
  };

  const closeForgotPassword = () => {
    setShowForgot(false);
    setForgotStep("email");
    setForgotMsg("");
    setLoginError("");
    setLoginCooldown(0); setForgotCooldown(0); setChangePwCooldown(0);
  };

  // Change password handlers
  const [userEmail, setUserEmail] = useState("");

  // Fetch email when personal center opens
  useEffect(() => {
    if (profileOpen && loggedIn) {
      api.getUserInfo().then((info) => {
        if (info.code === 0 && info.data) setUserEmail(info.data.phone || "");
      }).catch(() => {});
    }
  }, [profileOpen, loggedIn]);

  const openChangePassword = async () => {
    setChangePwStep("code");
    setChangePwCode("");
    setChangePwNewPw("");
    setChangePwMsg("");
    // Fetch email from server
    try {
      const info = await api.getUserInfo();
      if (info.code === 0 && info.data) {
        setUserEmail(info.data.phone || "");
      }
    } catch { /* ignore */ }
  };

  const handleChangePwSend = async () => {
    if (!userEmail) { setChangePwMsg("未获取到邮箱"); return; }
    setChangePwSending(true); setChangePwMsg("");
    try {
      await api.sendCode(userEmail);
      setChangePwMsg("验证码已发送，请查收邮箱");
    } catch (e: unknown) { setChangePwMsg(e instanceof Error ? e.message : "发送失败"); }
    setChangePwSending(false);
  };

  const handleChangePwSubmit = async () => {
    if (!changePwCode) { setChangePwMsg("请输入验证码"); return; }
    if (!changePwNewPw || changePwNewPw.length < 6) { setChangePwMsg("密码至少6位"); return; }
    setChangePwBusy(true); setChangePwMsg("");
    try {
      const r = await api.changePassword(changePwCode, changePwNewPw);
      if (r.code === 0) {
        setChangePwMsg("密码修改成功！");
        setTimeout(() => { setChangePwOpen(false); setChangePwStep("code"); setLoginCooldown(0); setForgotCooldown(0); setChangePwCooldown(0); }, 1500);
      } else { setChangePwMsg(r.message || "修改失败"); }
    } catch (e: unknown) { setChangePwMsg(e instanceof Error ? e.message : "修改失败"); }
    setChangePwBusy(false);
  };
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
    } catch (e: unknown) { setRechargeError(e instanceof Error ? e.message : "充值失败"); }
    setRechargeBusy(false);
  };

  const isHome = pathname === "/";
  const visibleItems = navItems.filter((item) => item.id !== "assets" || isAdmin);

  // Render a sidebar nav link
  const renderNavLink = (item: typeof navItems[0]) => {
    const isActive = item.id === "home" ? pathname === "/" : pathname.startsWith(item.href);
    return (
      <Link
        key={item.id}
        href={item.href}
        className={`sidebar-link ${isActive ? "active" : ""}`}
        title={sidebarCollapsed ? item.label : undefined}
      >
        <i className={item.icon}></i>
        {!sidebarCollapsed && <span>{item.label}</span>}
      </Link>
    );
  };

  const sidebarWidth = sidebarCollapsed ? 60 : 220;

  return (
    <div className="shell">
      {/* ═══ Left Sidebar ═══ */}
      <aside
        className={`sidebar ${sidebarCollapsed ? "collapsed" : ""}`}
        style={{ width: sidebarWidth }}
      >
        {/* Logo + toggle */}
        <div className="sidebar-header">
          {!sidebarCollapsed && (
            <Link href="/" className="sidebar-logo">
              <img src="/images/logo.png" alt="极灵AI" />
              <span>极灵AI</span>
            </Link>
          )}
          <button
            className="sidebar-toggle"
            type="button"
            onClick={toggleSidebar}
            title={sidebarCollapsed ? "展开侧栏" : "收起侧栏"}
          >
            <i className={sidebarCollapsed ? "ri-menu-unfold-line" : "ri-menu-fold-line"}></i>
          </button>
        </div>

        {/* Collapsed logo */}
        {sidebarCollapsed && (
          <Link href="/" className="sidebar-logo-collapsed" title="极灵AI">
            <img src="/images/logo.png" alt="极灵AI" />
          </Link>
        )}

        <div className="sidebar-divider" />

        {/* Nav items */}
        <nav className="sidebar-nav">
          {visibleItems.filter(i => i.section === "nav").map(renderNavLink)}
        </nav>

        <div className="sidebar-divider" />

        {/* Image tools */}
        {!sidebarCollapsed && <div className="sidebar-label">图片创作</div>}
        <nav className="sidebar-nav">
          {visibleItems.filter(i => i.section === "image").map(renderNavLink)}
        </nav>

        <div className="sidebar-divider" />

        {/* Video tools */}
        {!sidebarCollapsed && <div className="sidebar-label">视频创作</div>}
        <nav className="sidebar-nav">
          {visibleItems.filter(i => i.section === "video").map(renderNavLink)}
        </nav>

        <div className="sidebar-divider" />

        {/* More tools */}
        {!sidebarCollapsed && <div className="sidebar-label">更多工具</div>}
        <nav className="sidebar-nav">
          {visibleItems.filter(i => i.section === "more").map(renderNavLink)}
        </nav>

      </aside>

      {/* ═══ Top Bar ═══ */}
      <header className="topbar" style={{ left: sidebarWidth }}>
        <div className="topbar-inner">
          <ReminderTicker />
          <div className="topbar-actions">
            <button className="topbar-btn" type="button" onClick={() => setContactOpen(true)} title="客服">
              <i className="ri-customer-service-2-line"></i>
            </button>
            <button className="topbar-btn" type="button" onClick={openNoticePanel} title={`通知${unreadCount > 0 ? ` (${unreadCount})` : ""}`}>
              <i className="ri-notification-3-line"></i>
              {unreadCount > 0 && <span className="topbar-badge">{unreadCount > 99 ? "99+" : unreadCount}</span>}
            </button>
            <button className="topbar-btn" type="button" title={lightMode ? "暗黑模式" : "浅色模式"} onClick={toggleTheme}>
              <i className={lightMode ? "ri-moon-line" : "ri-sun-line"}></i>
            </button>
            <button className="topbar-btn" type="button" onClick={() => setPointsOpen(true)}>
              <i className="ri-wallet-3-line"></i>
              {loggedIn && user ? `${user.points} 积分` : "-- 积分"}
            </button>
            <button className="topbar-btn primary" type="button" onClick={() => setRechargeOpen(true)}>
              <i className="ri-flashlight-line"></i> 充值
            </button>
            {loggedIn && user ? (
              <div className="user-menu-wrapper">
                <button className="topbar-btn" type="button" onClick={() => setUserMenuOpen(!userMenuOpen)}>
                  <span className="sidebar-avatar" style={{width:20,height:20,fontSize:10}}>{user.username[0]}</span>
                  <span>{user.username}</span>
                </button>
                {userMenuOpen && (
                  <>
                    <div className="user-menu-backdrop" onClick={() => setUserMenuOpen(false)} />
                    <div className="user-dropdown">
                      <div className="user-dropdown-header">
                        <div className="avatar"><i className="ri-user-3-line"></i></div>
                        <div>
                          <div className="user-dropdown-name">{user.username}</div>
                          <div className="user-dropdown-points">{user.points} 积分</div>
                        </div>
                      </div>
                      <button className="user-dropdown-item" type="button" onClick={() => { setUserMenuOpen(false); setProfileOpen(true); }}>
                        <i className="ri-user-settings-line"></i> 个人中心
                      </button>
                      <button className="user-dropdown-item logout-item" type="button" onClick={() => { setUserMenuOpen(false); setConfirmLogout(true); }}>
                        <i className="ri-logout-box-line"></i> 退出登录
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <button className="topbar-btn primary" type="button" onClick={() => setLoginOpen(true)}>
                <i className="ri-user-3-line"></i> 登录
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ═══ Main Content ═══ */}
      <main className="main-content" style={{ marginLeft: sidebarWidth }}>
        <div className={isHome ? "home-main" : "route-page"}>{children}</div>
      </main>

      {/* ═══ Login Modal ═══ */}
      {loginOpen && (
        <div className="modal-overlay">
          <div className="login-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => { setLoginOpen(false); setLoginCooldown(0); setForgotCooldown(0); setChangePwCooldown(0); }} type="button">
              <i className="ri-close-line"></i>
            </button>
            <div className="login-modal-header">
              <h3>{showForgot ? "重置密码" : "登录极灵AI"}</h3>
              <p>{showForgot ? "验证邮箱后设置新密码" : (loginTab === "code" ? "使用邮箱快速登录" : "使用账号密码登录")}</p>
            </div>
            {showForgot ? (
              <div className="login-form">
                {forgotStep !== "done" && (
                  <div className="input-group">
                    <i className="ri-mail-line"></i>
                    <input type="email" placeholder="请输入注册邮箱" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} disabled={forgotStep !== "email"} />
                    {forgotStep === "email" && (
                      <button className="send-code-btn" type="button" onClick={() => { handleForgotSend(); startForgotCooldown(); }} disabled={forgotSending || forgotCooldown > 0}>{forgotSending ? "发送中..." : forgotCooldown > 0 ? `${forgotCooldown}s后重发` : "发送验证码"}</button>
                    )}
                  </div>
                )}
                {forgotStep === "code" && (
                  <>
                    <div className="input-group">
                      <i className="ri-lock-password-line"></i>
                      <input type="text" placeholder="请输入验证码" maxLength={6} value={forgotCode} onChange={(e) => setForgotCode(e.target.value)} />
                      <button className="send-code-btn" type="button" onClick={() => { handleForgotSend(); startForgotCooldown(); }} disabled={forgotSending || forgotCooldown > 0} style={{fontSize:11}}>{forgotSending ? "发送中..." : forgotCooldown > 0 ? `${forgotCooldown}s后重发` : "重新发送"}</button>
                    </div>
                    <div className="input-group">
                      <i className="ri-lock-password-line"></i>
                      <input type="password" placeholder="请输入新密码（至少6位）" value={forgotNewPw} onChange={(e) => setForgotNewPw(e.target.value)} />
                    </div>
                  </>
                )}
                {forgotMsg && <p style={{ color: forgotStep === "done" ? "#22c55e" : forgotMsg.includes("已发送") ? "#22c55e" : "#ef4444", fontSize: 13, marginBottom: 8 }}>{forgotMsg}</p>}
                {forgotStep === "done" ? (
                  <button className="login-submit-btn" type="button" onClick={closeForgotPassword}>返回登录</button>
                ) : forgotStep === "code" ? (
                  <button className="login-submit-btn" type="button" onClick={handleForgotReset} disabled={forgotBusy}>{forgotBusy ? "重置中..." : "重置密码"}</button>
                ) : null}
                <p style={{ textAlign: "center", marginTop: 8 }}>
                  <button type="button" onClick={closeForgotPassword} style={{ background:"none", border:"none", color:"var(--text-muted,#999)", cursor:"pointer", fontSize:13 }}>返回登录</button>
                </p>
              </div>
            ) : (
            <div className="login-form">
              <div className="model-tabs" style={{ marginBottom: 16 }}>
                <button className={`model-tab ${loginTab === "code" ? "active" : ""}`} type="button" onClick={() => setLoginTab("code")}>邮箱登录</button>
                <button className={`model-tab ${loginTab === "password" ? "active" : ""}`} type="button" onClick={() => setLoginTab("password")}>密码登录</button>
              </div>
              {loginTab === "code" ? (
                <>
                  <div className="input-group">
                    <i className="ri-mail-line"></i>
                    <input type="email" placeholder="请输入邮箱" value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                  <div className="input-group">
                    <i className="ri-lock-password-line"></i>
                    <input type="text" placeholder="请输入验证码" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
                    <button className="send-code-btn" type="button" disabled={loginCooldown > 0} onClick={async () => { if (email) { try { setLoginError(""); await api.sendCode(email); startLoginCooldown(); setLoginError("验证码已发送，请查收邮箱"); } catch (e: unknown) { setLoginError(e instanceof Error ? e.message : "发送失败"); } } }}>{loginCooldown > 0 ? `${loginCooldown}s后重发` : "获取验证码"}</button>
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
              {loginTab === "password" && (
                <p style={{ textAlign: "right", marginTop: -8, marginBottom: 12 }}>
                  <button type="button" onClick={openForgotPassword} style={{ background:"none", border:"none", color:"var(--primary,#6366f1)", cursor:"pointer", fontSize:13 }}>忘记密码？</button>
                </p>
              )}
              {loginError && <p style={{ color: "#ef4444", fontSize: 13, marginBottom: 8 }}>{loginError}</p>}
              <button className="login-submit-btn" type="button" onClick={handleLogin} disabled={loginBusy}>
                {loginBusy ? "登录中..." : "登录"}
              </button>
              <p className="login-agreement">登录即表示同意 <a href="#">《用户协议》</a> 和 <a href="#">《隐私政策》</a></p>
            </div>
            )}
          </div>
        </div>
      )}

      {/* ═══ Recharge Modal ═══ */}
      {rechargeOpen && (
        <div className="modal-overlay">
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
        <div className="modal-overlay">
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
        <div className="modal-overlay">
          <div className="notice-modal">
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
        <div className="modal-overlay">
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
        <div className="modal-overlay">
          <div className="contact-popup" onClick={(e) => e.stopPropagation()}>
            <button className="contact-popup-close" type="button" onClick={() => setContactOpen(false)}><i className="ri-close-line"></i></button>
            <div className="contact-popup-icon"><i className="ri-customer-service-2-line"></i></div>
            <h3>联系我们</h3>
            <p>遇到问题？随时联系</p>
            <div className="contact-popup-qr">
              <img src="/images/qr-code.png" alt="客服二维码" className="qr-code-img" />
              <span>扫码添加微信</span>
            </div>
            <button className="contact-popup-btn" type="button">立即咨询</button>
          </div>
        </div>
      )}

      {/* ═══ Personal Center Modal ═══ */}
      {profileOpen && loggedIn && user && (
        <div className="modal-overlay">
          <div className="contact-popup" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 380 }}>
            <button className="contact-popup-close" type="button" onClick={() => { setProfileOpen(false); setChangePwOpen(false); }}><i className="ri-close-line"></i></button>
            <div className="contact-popup-icon"><i className="ri-user-3-line"></i></div>
            <h3>个人中心</h3>
            <div style={{ width: "100%", marginTop: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--border-color)", fontSize: 14 }}>
                <span style={{ color: "var(--text-muted)" }}>用户名</span>
                <span>{user.username}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--border-color)", fontSize: 14 }}>
                <span style={{ color: "var(--text-muted)" }}>邮箱</span>
                <span>{userEmail || "—"}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--border-color)", fontSize: 14 }}>
                <span style={{ color: "var(--text-muted)" }}>积分</span>
                <span>{user.points}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--border-color)", fontSize: 14 }}>
                <span style={{ color: "var(--text-muted)" }}>角色</span>
                <span>{isAdmin ? "管理员" : "用户"}</span>
              </div>
            </div>
            <button className="contact-popup-btn" type="button" onClick={() => { openChangePassword(); setChangePwOpen(true); }} style={{ marginTop: 16 }}>
              <i className="ri-lock-password-line"></i> 修改密码
            </button>
          </div>
        </div>
      )}

      {/* ═══ Change Password Modal ═══ */}
      {changePwOpen && (
        <div className="modal-overlay">
          <div className="contact-popup" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 380 }}>
            <button className="contact-popup-close" type="button" onClick={() => { setChangePwOpen(false); setChangePwStep("code"); setLoginCooldown(0); setForgotCooldown(0); setChangePwCooldown(0); }}><i className="ri-close-line"></i></button>
            <div className="contact-popup-icon"><i className="ri-lock-password-line"></i></div>
            <h3>修改密码</h3>
            <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 8 }}>
              验证码将发送至 {userEmail || "您的邮箱"}
            </p>
            {changePwStep === "code" ? (
              <>
                <div className="input-group" style={{ width: "100%", marginBottom: 12 }}>
                  <i className="ri-lock-password-line"></i>
                  <input type="text" placeholder="请输入验证码" maxLength={6} value={changePwCode} onChange={(e) => setChangePwCode(e.target.value)} />
                  <button className="send-code-btn" type="button" onClick={() => { handleChangePwSend(); startChangePwCooldown(); }} disabled={changePwSending || changePwCooldown > 0}>{changePwSending ? "发送中..." : changePwCooldown > 0 ? `${changePwCooldown}s后重发` : "获取验证码"}</button>
                </div>
                {changePwMsg && <p style={{ color: changePwMsg.includes("已发送") ? "#22c55e" : "#ef4444", fontSize: 13, marginBottom: 8 }}>{changePwMsg}</p>}
                <button className="contact-popup-btn" type="button" onClick={() => setChangePwStep("password")} disabled={!changePwCode}>
                  下一步
                </button>
              </>
            ) : (
              <>
                <div className="input-group" style={{ width: "100%", marginBottom: 12 }}>
                  <i className="ri-lock-password-line"></i>
                  <input type="password" placeholder="请输入新密码（至少6位）" value={changePwNewPw} onChange={(e) => setChangePwNewPw(e.target.value)} />
                </div>
                {changePwMsg && <p style={{ color: changePwMsg.includes("成功") ? "#22c55e" : "#ef4444", fontSize: 13, marginBottom: 8 }}>{changePwMsg}</p>}
                <button className="contact-popup-btn" type="button" onClick={handleChangePwSubmit} disabled={changePwBusy}>
                  {changePwBusy ? "提交中..." : "确认修改"}
                </button>
                <p style={{ textAlign: "center", marginTop: 8 }}>
                  <button type="button" onClick={() => setChangePwStep("code")} style={{ background:"none", border:"none", color:"var(--text-muted,#999)", cursor:"pointer", fontSize:13 }}>返回上一步</button>
                </p>
              </>
            )}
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
