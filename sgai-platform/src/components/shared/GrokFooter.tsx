"use client";

import { useState } from "react";
import * as api from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface GrokFooterProps {
  label: string;
  cost: number;
  icon?: string;
  toolName?: string;
  getParams?: () => Record<string, unknown>;
  disabled?: boolean;
  disabledHint?: string;
}

export default function GrokFooter({
  label,
  cost,
  icon = "ri-sparkling-2-line",
  toolName,
  getParams,
  disabled = false,
  disabledHint,
}: GrokFooterProps) {
  const { loggedIn, refreshPoints } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const handleGenerate = async () => {
    if (!toolName) return;
    if (!loggedIn) {
      setMessage("请先登录后再创作");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const params = getParams ? getParams() : {};
      const r = await api.generateTask(toolName, params);
      if (r.code === 0 && r.data) {
        refreshPoints(r.data.remainingPoints);
        setMessage(`任务已提交！消耗 ${r.data.pointsCost} 积分，任务ID: ${r.data.taskId.slice(0, 12)}...`);
      } else {
        setMessage(r.message || "提交失败");
      }
    } catch (e: unknown) {
      setMessage(e instanceof Error ? e.message : "生成失败");
    }
    setBusy(false);
  };

  return (
    <footer className="grok-footer">
      {disabledHint && (
        <div className="task-message" style={{ color: "#ef4444", fontSize: 13, marginBottom: 8 }}>
          <i className="ri-error-warning-line" style={{ marginRight: 4 }}></i>{disabledHint}
        </div>
      )}
      {message && (
        <div className="task-message" style={{ color: message.includes("失败") || message.includes("不足") ? "#ef4444" : "#10b981", fontSize: 13, marginBottom: 8 }}>
          {message}
        </div>
      )}
      <button className="gen-btn" type="button" onClick={handleGenerate} disabled={busy || disabled}>
        <i className={icon}></i> {busy ? "提交中..." : label}{" "}
        <span className="cost">预计消耗 {cost} 积分</span>
      </button>
    </footer>
  );
}
