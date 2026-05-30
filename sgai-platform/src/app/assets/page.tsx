"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import HistoryPanel from "@/components/shared/HistoryPanel";

export default function AssetsPage() {
  const { loggedIn, user, loading, isAdmin } = useAuth();
  const [activeFolder, setActiveFolder] = useState("默认文件夹");

  if (loading) return null;

  if (!isAdmin) {
    return (
      <div className="grok-page">
        <div className="grok-body">
          <div className="empty-state" style={{ flex: 1, minHeight: "60vh" }}>
            <div className="empty-icon"><i className="ri-lock-line"></i></div>
            <h4>无访问权限</h4>
            <p>资产管理仅限管理员访问</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grok-page">
      <div className="grok-body">
        <div className="assets-layout">
          <aside className="asset-sidebar">
            <div className="asset-storage-bar">
              <div className="bar-label">
                <span>存储空间</span><span>1.2GB / 10GB</span>
              </div>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: "12%" }}></div>
              </div>
            </div>
            {loggedIn && (
              <button className="asset-create-btn" type="button">
                <i className="ri-add-line"></i> 新建文件夹
              </button>
            )}
            <div style={{ padding: "16px 0", color: "var(--text-muted)", fontSize: 12 }}>
              <div
                style={{ padding: "8px 0", cursor: "pointer", color: activeFolder === "默认文件夹" ? "var(--text-color)" : "var(--text-muted)" }}
                onClick={() => setActiveFolder("默认文件夹")}
              >
                <i className="ri-folder-3-line" style={{ marginRight: 8 }}></i>默认文件夹
              </div>
              <div
                style={{ padding: "8px 0", cursor: "pointer", color: activeFolder === "我的图片" ? "var(--text-color)" : "var(--text-muted)" }}
                onClick={() => setActiveFolder("我的图片")}
              >
                <i className="ri-folders-line" style={{ marginRight: 8 }}></i>我的图片
              </div>
              <div
                style={{ padding: "8px 0", cursor: "pointer", color: activeFolder === "AI生成" ? "var(--text-color)" : "var(--text-muted)" }}
                onClick={() => setActiveFolder("AI生成")}
              >
                <i className="ri-folders-line" style={{ marginRight: 8 }}></i>AI生成
              </div>
            </div>
          </aside>
          <div className="asset-content">
            {loggedIn ? (
              <>
                <div className="asset-toolbar">
                  <div className="filter-tabs">
                    <button type="button" className="filter-tab active">全部</button>
                    <button type="button" className="filter-tab">用户上传</button>
                    <button type="button" className="filter-tab">AI生成</button>
                  </div>
                  <div className="asset-actions">
                    <button type="button"><i className="ri-delete-bin-line"></i>批量删除</button>
                    <button type="button"><i className="ri-download-line"></i>批量下载</button>
                    <button type="button" className="upload-btn">
                      <i className="ri-upload-cloud-line"></i>上传文件
                    </button>
                  </div>
                </div>
                <div className="assets-grid">
                  <div className="asset-card add-card">
                    <div className="add-card-inner">
                      <i className="ri-add-line"></i>
                      <span>上传文件</span>
                    </div>
                  </div>
                  <div className="asset-card placeholder-card">
                    <div className="placeholder-icon"><i className="ri-image-line"></i></div>
                    <span>暂无素材</span>
                  </div>
                  <div className="asset-card placeholder-card">
                    <div className="placeholder-icon"><i className="ri-image-line"></i></div>
                    <span>暂无素材</span>
                  </div>
                  <div className="asset-card placeholder-card">
                    <div className="placeholder-icon"><i className="ri-image-line"></i></div>
                    <span>暂无素材</span>
                  </div>
                  <div className="asset-card placeholder-card">
                    <div className="placeholder-icon"><i className="ri-image-line"></i></div>
                    <span>暂无素材</span>
                  </div>
                </div>
              </>
            ) : (
              <div className="empty-state">
                <div className="empty-icon"><i className="ri-user-line"></i></div>
                <h4>请登录后查看</h4>
                <p>登录后可以管理和查看您的素材文件</p>
              </div>
            )}
          </div>
        </div>
        <HistoryPanel />
      </div>
    </div>
  );
}
