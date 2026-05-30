"use client";

import { useState } from "react";

interface Option {
  val: string;
  desc?: string;
}

interface OptionGroupProps {
  icon: string;
  label: string;
  options: Option[];
  defaultIndex?: number;
  variant?: "default" | "model-tab" | "duration-tab";
  onSelect?: (value: string) => void;
}

export default function OptionGroup({
  icon,
  label,
  options,
  defaultIndex = 0,
  variant = "default",
  onSelect,
}: OptionGroupProps) {
  const [selected, setSelected] = useState(defaultIndex);

  const handleSelect = (i: number, opt: Option) => {
    setSelected(i);
    onSelect?.(opt.val);
  };

  if (variant === "model-tab") {
    return (
      <div className="section">
        <div className="section-label">
          <span className="label-icon"><i className={icon}></i></span>{label}
        </div>
        <div className="model-tabs">
          {options.map((opt, i) => (
            <button
              key={i}
              type="button"
              className={`model-tab ${i === selected ? "active" : ""}`}
              onClick={() => handleSelect(i, opt)}
            >
              <span className="t">{opt.val}</span>
              {opt.desc && <span className="s">{opt.desc}</span>}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="section">
      <div className="section-label">
        <span className="label-icon"><i className={icon}></i></span>{label}
      </div>
      <div className="option-group">
        {options.map((opt, i) => (
          <button
            key={i}
            type="button"
            className={`option-btn ${i === selected ? "active" : ""}`}
            onClick={() => handleSelect(i, opt)}
          >
            <span className="val">{opt.val}</span>
            {opt.desc && <span className="desc">{opt.desc}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
