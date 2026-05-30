"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import ToolHeader from "@/components/shared/ToolHeader";
import UploadBox from "@/components/shared/UploadBox";
import PromptSection from "@/components/shared/PromptSection";
import OptionGroup from "@/components/shared/OptionGroup";
import GrokFooter from "@/components/shared/GrokFooter";
import HistoryPanel from "@/components/shared/HistoryPanel";

function ImitateInner() {
  const params = useSearchParams();
  const initialPrompt = params.get("prompt") || "";

  const [aspectRatio, setAspectRatio] = useState("1:1");
  const [generateCount, setGenerateCount] = useState("1");
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [promptText, setPromptText] = useState(initialPrompt);

  const getParams = () => ({
    prompt: promptText,
    aspect_ratio: aspectRatio,
    generate_count: generateCount,
    image_url: uploadedUrls.length > 0 ? uploadedUrls[0] : "",
  });

  return (
    <div className="grok-page">
      <div className="grok-body">
        <div className="grok-left">
          <ToolHeader icon="ri-image-edit-line" title="一键仿图" desc="上传参考图片，提取风格后快速生成相似作品" />

          <UploadBox hint="上传你想要模仿风格的参考图片" buttonLabel="上传参考图" buttonIcon="ri-image-line" onUploaded={setUploadedUrls} />

          <PromptSection placeholder="描述你想要生成的内容（可选留空，AI将基于参考图自动创作）..." initialValue={initialPrompt} onChange={setPromptText} />

          <OptionGroup
            icon="ri-aspect-ratio-line"
            label="图片比例"
            options={[{ val: "1:1" }, { val: "4:3" }, { val: "3:4" }, { val: "16:9" }, { val: "9:16" }]}
            onSelect={(v) => setAspectRatio(v)}
          />
          <OptionGroup
            icon="ri-stack-line"
            label="生成数量"
            options={[{ val: "1" }, { val: "2", desc: "2张" }, { val: "4", desc: "4张" }]}
            onSelect={(v) => setGenerateCount(v)}
          />
          <GrokFooter label="开始仿图" cost={100} toolName="imitate" getParams={getParams} />
        </div>
        <HistoryPanel toolName="imitate" />
      </div>
    </div>
  );
}

export default function ImitatePage() {
  return (
    <Suspense fallback={<div className="grok-page"><div className="grok-body"><div className="grok-left" style={{ display:"flex",alignItems:"center",justifyContent:"center",color:"var(--text-muted)" }}>加载中...</div></div></div>}>
      <ImitateInner />
    </Suspense>
  );
}
