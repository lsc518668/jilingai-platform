"use client";

import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("[ErrorBoundary]", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div style={{
          display: "flex", flexDirection: "column", alignItems: "center",
          justifyContent: "center", minHeight: "200px", padding: "40px",
          color: "var(--text-muted, #999)", gap: "12px"
        }}>
          <i className="ri-error-warning-line" style={{ fontSize: "48px", color: "var(--danger, #ef4444)" }}></i>
          <h3 style={{ margin: 0, color: "var(--text-color, #333)" }}>页面暂时无法显示</h3>
          <p style={{ margin: 0, fontSize: "14px" }}>{this.state.error?.message || "未知错误"}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, error: null })}
            style={{
              marginTop: "8px", padding: "8px 20px", borderRadius: "8px",
              border: "1px solid var(--border-color, #ddd)", cursor: "pointer",
              background: "var(--surface-1, #fff)", color: "var(--text-color, #333)"
            }}
          >
            重试
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
