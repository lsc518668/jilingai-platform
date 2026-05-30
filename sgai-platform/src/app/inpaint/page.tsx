"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import ToolHeader from "@/components/shared/ToolHeader";
import UploadBox from "@/components/shared/UploadBox";
import PromptSection from "@/components/shared/PromptSection";
import GrokFooter from "@/components/shared/GrokFooter";
import HistoryPanel from "@/components/shared/HistoryPanel";

function InpaintInner() {
  const params = useSearchParams();
  const initialPrompt = params.get("prompt") || "";
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [promptText, setPromptText] = useState(initialPrompt);

  const getParams = () => ({
    prompt: promptText,
    image_url: uploadedUrls.length > 0 ? uploadedUrls[0] : "",
  });

  return (
    <div className="grok-page">
      <div className="grok-body">
        <div className="grok-left">
          <ToolHeader icon="ri-edit-box-line" title="局部编辑" desc="上传图片，圈出要修改的区域，AI自动修复与替换" />

          <UploadBox hint="请上传需要编辑的图片" buttonLabel="上传图片" onUploaded={setUploadedUrls} />

          <PromptSection
            placeholder="请描述你想要修改的内容，例如：把背景换成蓝天白云、去掉画面中的人物..."
            label="修改描述"
            initialValue={initialPrompt} onChange={setPromptText}
          />

          <GrokFooter label="开始编辑" cost={200} icon="ri-edit-box-line" toolName="inpaint" getParams={getParams} />
        </div>
        <HistoryPanel toolName="inpaint" />
      </div>
    </div>
  );
}

export default function InpaintPage() {
  return (
    <Suspense fallback={<div className="grok-page"><div className="grok-body"><div className="grok-left" style={{ display:"flex",alignItems:"center",justifyContent:"center",color:"var(--text-muted)" }}>加载中...</div></div></div>}>
      <InpaintInner />
    </Suspense>
  );
}
