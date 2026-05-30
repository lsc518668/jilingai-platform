"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import ToolHeader from "@/components/shared/ToolHeader";
import UploadBox from "@/components/shared/UploadBox";
import PromptSection from "@/components/shared/PromptSection";
import OptionGroup from "@/components/shared/OptionGroup";
import GrokFooter from "@/components/shared/GrokFooter";
import HistoryPanel from "@/components/shared/HistoryPanel";

function GptImageInner() {
  const params = useSearchParams();
  const initialPrompt = params.get("prompt") || "";

  const [aspectRatio, setAspectRatio] = useState("1:1");
  const [quality, setQuality] = useState("标准");
  const [count, setCount] = useState("1");
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [promptText, setPromptText] = useState(initialPrompt);

  const getParams = () => ({
    prompt: promptText || "A beautiful image",
    aspect_ratio: aspectRatio,
    quality: quality,
    count: parseInt(count),
    image_url: uploadedUrls.length > 0 ? uploadedUrls[0] : "",
  });

  return (
    <div className="grok-page">
      <div className="grok-body">
        <div className="grok-left">
          <ToolHeader icon="ri-openai-fill" title="Image生成" desc="Image-2高质量图片生成，理解力更强，画质更细腻" />
          <UploadBox hint="可选：上传参考图片帮助AI理解构图" onUploaded={setUploadedUrls} />
          <PromptSection
            placeholder="请描述你想要的图片，支持中英文。例如：A serene Japanese garden with cherry blossoms..."
            initialValue={initialPrompt} onChange={setPromptText}
          />
          <OptionGroup
            icon="ri-aspect-ratio-line"
            label="图片比例"
            options={[{ val: "1:1" }, { val: "16:9" }, { val: "9:16" }]}
            onSelect={(v) => setAspectRatio(v)}
          />
          <OptionGroup
            icon="ri-hd-line"
            label="图片质量"
            options={[{ val: "标准" }, { val: "高清", desc: "高细节" }]}
            onSelect={(v) => setQuality(v)}
          />
          <OptionGroup
            icon="ri-stack-line"
            label="生成数量"
            options={[{ val: "1" }, { val: "2", desc: "2张" }, { val: "4", desc: "4张" }]}
            onSelect={(v) => setCount(v)}
          />
          <GrokFooter label="开始生成" cost={200} toolName="gpt-image" getParams={getParams} />
        </div>
        <HistoryPanel toolName="gpt-image" />
      </div>
    </div>
  );
}

export default function GptImagePage() {
  return (
    <Suspense fallback={<div className="grok-page"><div className="grok-body"><div className="grok-left" style={{ display:"flex",alignItems:"center",justifyContent:"center",color:"var(--text-muted)" }}>加载中...</div></div></div>}>
      <GptImageInner />
    </Suspense>
  );
}
