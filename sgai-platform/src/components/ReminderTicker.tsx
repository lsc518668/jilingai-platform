"use client";

import { useState, useEffect } from "react";
import { getReminderText } from "@/lib/api";

const DEFAULT_MSG = "温馨提醒：平台数据只保存一周，请各位用户及时保存，以免丢失";

export default function ReminderTicker() {
  const [msg, setMsg] = useState(DEFAULT_MSG);

  useEffect(() => {
    getReminderText().then(setMsg);
  }, []);

  return (
    <div className="header-reminder">
      <div className="reminder-track">
        <div className="reminder-item">
          <span className="reminder-icon">💡</span>
          <span className="reminder-text">{msg}</span>
        </div>
        <div className="reminder-item">
          <span className="reminder-icon">💡</span>
          <span className="reminder-text">{msg}</span>
        </div>
      </div>
    </div>
  );
}
