"use client";

import { useState, useRef, useEffect } from "react";

interface Message {
  role: "ai" | "user";
  text: string;
  quickActions?: { label: string; icon: string; prompt: string }[];
}

const QUICK_ACTIONS = [
  { label: "产品宣传", icon: "ri-product-hunt-line", prompt: "我想做一个产品宣传视频" },
  { label: "口红广告", icon: "ri-heart-line", prompt: "我想做一个口红广告视频" },
  { label: "手表展示", icon: "ri-time-line", prompt: "我想做一个手表的展示视频" },
  { label: "运动鞋广告", icon: "ri-run-line", prompt: "我想做一个运动鞋的广告视频" },
];

const INITIAL_MESSAGE: Message = {
  role: "ai",
  text: "你好！我是AI提示词助手。\n\n请告诉我你想要做什么类型的视频，或者直接点击下方的快捷按钮开始：",
  quickActions: QUICK_ACTIONS,
};

interface Props {
  open: boolean;
  onClose: () => void;
  onApplyPrompt?: (text: string) => void;
  toolLabel?: string;
}

export default function DeepseekAssistant({ open, onClose, onApplyPrompt, toolLabel }: Props) {
  const [messages, setMessages] = useState<Message[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  // Reset on open
  useEffect(() => {
    if (open) setMessages([INITIAL_MESSAGE]);
  }, [open]);

  // Scroll to bottom
  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [messages]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return;
    const userMsg: Message = { role: "user", text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const token = localStorage.getItem("token") || "";
      const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";
      const res = await fetch(`${API_BASE}/api/ai-assistant`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify({
          messages: [
            { role: "system", content: `你是极灵AI的提示词助手，帮助用户创作高质量的AI视频/图片生成提示词。当前工具：${toolLabel || "通用"}。请用中文回复，帮助用户完善他们的提示词，使其更加具体、生动、适合AI生成。` },
            ...messages.filter((m) => m.role !== "ai" || !m.quickActions).map((m) => ({ role: m.role, content: m.text })),
            { role: "user", content: text },
          ],
        }),
      });
      const data = await res.json();
      const reply: Message = { role: "ai", text: data.reply || "抱歉，我暂时无法回复，请稍后再试。" };
      setMessages((prev) => [...prev, reply]);
    } catch {
      setMessages((prev) => [...prev, { role: "ai", text: "网络连接失败，请检查网络后重试。" }]);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickAction = (prompt: string) => sendMessage(prompt);

  const handleApply = (text: string) => {
    if (onApplyPrompt) onApplyPrompt(text);
    onClose();
  };

  if (!open) return null;

  return (
    <div className="deepseek-modal-overlay" onClick={onClose}>
      <div className="deepseek-modal" onClick={(e) => e.stopPropagation()}>
        <div className="deepseek-header">
          <h4><i className="ri-robot-line"></i> AI 提示词助手</h4>
          <button className="deepseek-close-btn" type="button" onClick={onClose}>
            <i className="ri-close-line"></i>
          </button>
        </div>
        <div className="deepseek-body" ref={bodyRef}>
          {messages.map((msg, idx) => (
            <div key={idx} className={`deepseek-msg ${msg.role}`}>
              <div className="msg-avatar">
                <i className={msg.role === "ai" ? "ri-robot-line" : "ri-user-3-line"}></i>
              </div>
              <div className="msg-content">
                <div className="msg-text">{msg.text}</div>
                {msg.quickActions && (
                  <div className="deepseek-quick-actions">
                    {msg.quickActions.map((qa, qi) => (
                      <button
                        key={qi}
                        className="deepseek-quick-btn"
                        type="button"
                        onClick={() => handleQuickAction(qa.prompt)}
                      >
                        <i className={qa.icon}></i> {qa.label}
                      </button>
                    ))}
                  </div>
                )}
                {msg.role === "ai" && idx === messages.length - 1 && !msg.quickActions && (
                  <button className="deepseek-apply-btn" type="button" onClick={() => handleApply(msg.text)}>
                    <i className="ri-check-line"></i> 使用此提示词
                  </button>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="deepseek-msg ai">
              <div className="msg-avatar"><i className="ri-robot-line"></i></div>
              <div className="msg-content"><div className="msg-text typing-dots"><span>.</span><span>.</span><span>.</span></div></div>
            </div>
          )}
        </div>
        <div className="deepseek-footer">
          <input
            type="text"
            className="deepseek-input"
            placeholder="输入您的需求，比如：我想做一个护肤品广告..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") sendMessage(input); }}
            disabled={loading}
          />
          <button
            className="deepseek-send-btn"
            type="button"
            onClick={() => sendMessage(input)}
            disabled={loading || !input.trim()}
          >
            <i className="ri-send-plane-fill"></i>
          </button>
        </div>
      </div>
    </div>
  );
}
