"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import ToolHeader from "@/components/shared/ToolHeader";
import PromptSection from "@/components/shared/PromptSection";
import OptionGroup from "@/components/shared/OptionGroup";
import GrokFooter from "@/components/shared/GrokFooter";
import HistoryPanel from "@/components/shared/HistoryPanel";

function ProductNoteInner() {
  const params = useSearchParams();
  const initialPrompt = params.get("prompt") || "";

  const [platform, setPlatform] = useState("淘宝");
  const [noteStyle, setNoteStyle] = useState("种草推荐");
  const [promptText, setPromptText] = useState(initialPrompt);

  const getParams = () => ({
    prompt: promptText,
    platform: platform,
    note_style: noteStyle,
  });

  return (
    <div className="grok-page">
      <div className="grok-body">
        <div className="grok-left">
          <ToolHeader icon="ri-article-line" title="电商笔记" desc="AI智能种草笔记生成，一键输出带货文案" />

          <div className="note-input-group">
            <div className="section-label">
              <span className="label-icon"><i className="ri-shopping-bag-3-line"></i></span>商品信息
            </div>
            <div className="input-row">
              <input className="input-field" type="text" placeholder="商品名称" />
              <input className="input-field" type="text" placeholder="商品链接（可选）" />
            </div>
          </div>

          <PromptSection placeholder="请输入商品卖点、目标人群、使用场景等补充信息..." label="商品描述" initialValue={initialPrompt} onChange={setPromptText} />

          <OptionGroup
            icon="ri-store-2-line"
            label="发布平台"
            options={[{ val: "淘宝" }, { val: "京东" }, { val: "拼多多" }, { val: "抖音" }]}
            onSelect={(v) => setPlatform(v)}
          />
          <OptionGroup
            icon="ri-quill-pen-line"
            label="笔记风格"
            options={[{ val: "种草推荐" }, { val: "测评对比" }, { val: "教程指南" }]}
            onSelect={(v) => setNoteStyle(v)}
          />
          <GrokFooter label="生成笔记" cost={200} icon="ri-article-line" toolName="product-note" getParams={getParams} />
        </div>
        <HistoryPanel toolName="product-note" />
      </div>
    </div>
  );
}

export default function ProductNotePage() {
  return (
    <Suspense fallback={<div className="grok-page"><div className="grok-body"><div className="grok-left" style={{ display:"flex",alignItems:"center",justifyContent:"center",color:"var(--text-muted)" }}>加载中...</div></div></div>}>
      <ProductNoteInner />
    </Suspense>
  );
}
