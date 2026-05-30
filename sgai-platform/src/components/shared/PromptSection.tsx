"use client";

import { useState } from "react";
import DeepseekAssistant from "./DeepseekAssistant";

interface PromptSectionProps {
  placeholder?: string;
  maxLength?: number;
  showExpand?: boolean;
  showAIRefine?: boolean;
  label?: string;
  initialValue?: string;
  onChange?: (text: string) => void;
}

export default function PromptSection({
  placeholder = "请用中文描述您想要的效果...",
  maxLength = 5000,
  showExpand = false,
  showAIRefine = true,
  label = "提示词",
  initialValue = "",
  onChange,
}: PromptSectionProps) {
  const [text, setText] = useState(initialValue);
  const [expanded, setExpanded] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);

  const handleTextChange = (val: string) => {
    setText(val);
    if (onChange) onChange(val);
  };

  return (
    <div className="prompt-section">
      <div className="prompt-header">
        <div className="label">
          <i className="ri-magic-line"></i>{label}
          {showExpand && (
            <button className="prompt-expand-btn" type="button" title="展开编辑"
              onClick={() => setExpanded(true)}>
              <i className="ri-fullscreen-line"></i>
            </button>
          )}
        </div>
        <div className="actions">
          {showAIRefine && (
            <button type="button" className="action-link">
              <i className="ri-magic-line"></i>AI润色
            </button>
          )}
        </div>
      </div>
      <div className="prompt-wrapper">
        <textarea
          className="prompt-textarea"
          maxLength={maxLength}
          placeholder={placeholder}
          value={text}
          onChange={(e) => handleTextChange(e.target.value)}
        />
        <div className="prompt-footer">
          <button type="button" className="deepseek" onClick={() => setAssistantOpen(true)}>
            <i className="ri-robot-line"></i> AI助手
          </button>
          <span>{text.length} / {maxLength}</span>
        </div>
      </div>

      {expanded && (
        <div className="prompt-modal-overlay" onClick={() => setExpanded(false)}>
          <div className="prompt-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="prompt-modal-header">
              <h4>编辑提示词</h4>
              <button className="close-btn" type="button" onClick={() => setExpanded(false)}>
                <i className="ri-close-line"></i>
              </button>
            </div>
            <div className="prompt-modal-body">
              <textarea
                className="prompt-modal-textarea"
                placeholder={placeholder}
                maxLength={maxLength}
                value={text}
                onChange={(e) => handleTextChange(e.target.value)}
              />
              <div className="prompt-modal-count">{text.length} / {maxLength}</div>
            </div>
            <div className="prompt-modal-footer">
              <button className="btn btn-cancel" type="button" onClick={() => setExpanded(false)}>取消</button>
              <button className="btn btn-confirm" type="button" onClick={() => setExpanded(false)}>确定</button>
            </div>
          </div>
        </div>
      )}
      <DeepseekAssistant
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        onApplyPrompt={(t) => setText(t)}
      />
    </div>
  );
}
