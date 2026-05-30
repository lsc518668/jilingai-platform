"use client";

import { useState, useEffect } from "react";
import * as api from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface HistoryPanelProps {
  title?: string;
  toolName?: string;
}

export default function HistoryPanel({ title = "生成记录", toolName }: HistoryPanelProps) {
  const { loggedIn, user } = useAuth();
  const [items, setItems] = useState<api.TaskStatus[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch history on mount
  useEffect(() => {
    if (loggedIn) {
      setLoading(true);
      api.getHistoryList({ tool: toolName, pageSize: 50 })
        .then((r) => {
          if (r.code === 0 && r.data) setItems(r.data.list);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [loggedIn, toolName]);

  const handleRefresh = () => {
    if (!loggedIn) return;
    setLoading(true);
    api.getHistoryList({ tool: toolName, pageSize: 50 })
      .then((r) => {
        if (r.code === 0 && r.data) setItems(r.data.list);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  const taskStatusText: Record<string, string> = {
    processing: "处理中",
    done: "已完成",
    failed: "失败",
  };

  return (
    <aside className="grok-right">
      <header className="grok-right-header">
        <h3><i className="ri-history-line"></i>{title}</h3>
        <button type="button" className="history-refresh-btn" onClick={handleRefresh} disabled={loading}>
          <i className="ri-refresh-line"></i>{loading ? "刷新中..." : "刷新"}
        </button>
      </header>
      <div className="grok-right-body">
        {!loggedIn ? (
          <div className="empty">
            <div className="empty-icon"><i className="ri-user-line"></i></div>
            <h4>请登录后查看{title}</h4>
            <p>登录后可以查看和管理您的作品</p>
          </div>
        ) : loading ? (
          <div className="empty"><p>加载中...</p></div>
        ) : items.length === 0 ? (
          <div className="empty">
            <div className="empty-icon"><i className="ri-file-list-3-line"></i></div>
            <h4>暂无{title}</h4>
            <p>开始创作后，记录将在这里显示</p>
          </div>
        ) : (
          <div className="history-items">
            {items.map((item) => {
              let files: string[] = [];
              try { files = typeof item.result_files === "string" ? JSON.parse(item.result_files) : item.result_files || []; } catch {}
              return (
                <div key={item.id} className="history-item">
                  <div className="history-item-header">
                    <span className="history-item-status" style={{ color: item.status === "done" ? "#10b981" : item.status === "failed" ? "#ef4444" : "#f59e0b" }}>
                      {taskStatusText[item.status] || item.status}
                    </span>
                    <span className="history-item-time">{item.created_at?.slice(0, 19)?.replace("T", " ")}</span>
                  </div>
                  <div className="history-item-body">
                    <span className="history-item-tool">{item.tool}</span>
                    {item.points_cost > 0 && <span className="history-item-cost">-{item.points_cost} 积分</span>}
                  </div>
                  {files.length > 0 && (
                    <div className="history-item-results">
                      {files.map((f: string, i: number) => {
                        const isVideo = /\.(mp4|mov|webm)(\?|$)/i.test(f) || ["wanxiang", "hotcopy"].includes(item.tool);
                        return isVideo ? (
                          <video key={i} src={f} controls className="history-item-thumb" style={{ width: "100%", maxHeight: 200, objectFit: "cover", borderRadius: 8 }} />
                        ) : (
                          <img key={i} src={f} alt={`Result ${i + 1}`} className="history-item-thumb" loading="lazy" />
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
