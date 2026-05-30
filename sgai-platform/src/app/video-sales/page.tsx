"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import ToolHeader from "@/components/shared/ToolHeader";
import UploadBox from "@/components/shared/UploadBox";
import PromptSection from "@/components/shared/PromptSection";
import OptionGroup from "@/components/shared/OptionGroup";
import GrokFooter from "@/components/shared/GrokFooter";
import HistoryPanel from "@/components/shared/HistoryPanel";

function VideoSalesInner() {
  const params = useSearchParams();
  const initialPrompt = params.get("prompt") || "";

  const [voice, setVoice] = useState("男声");
  const [speed, setSpeed] = useState("正常");
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [promptText, setPromptText] = useState(initialPrompt);

  const getParams = () => ({
    prompt: promptText,
    voice: voice,
    speed: speed,
    image_url: uploadedUrls.length > 0 ? uploadedUrls[0] : "",
  });

  return (
    <div className="grok-page">
      <div className="grok-body">
        <div className="grok-left">
          <ToolHeader icon="ri-live-line" title="视频口播带货" desc="AI口播带货视频生成，真人级口播，自然流畅" />

          <UploadBox hint="上传商品图片（可选），不传则纯文字生成" buttonLabel="上传商品图" onUploaded={setUploadedUrls} />

          <PromptSection
            placeholder="请输入口播文案或商品卖点，例如：这款洗面奶泡沫丰富，温和不刺激，适合所有肤质..."
            label="口播文案"
            initialValue={initialPrompt} onChange={setPromptText}
          />

          <OptionGroup
            icon="ri-user-voice-line"
            label="主播声音"
            options={[{ val: "男声" }, { val: "女声" }]}
            onSelect={(v) => setVoice(v)}
          />
          <OptionGroup
            icon="ri-speed-line"
            label="语速"
            options={[{ val: "正常" }, { val: "稍快" }]}
            onSelect={(v) => setSpeed(v)}
          />
          <GrokFooter label="生成视频" cost={400} icon="ri-live-line" toolName="video-sales" getParams={getParams} />
        </div>
        <HistoryPanel toolName="video-sales" />
      </div>
    </div>
  );
}

export default function VideoSalesPage() {
  return (
    <Suspense fallback={<div className="grok-page"><div className="grok-body"><div className="grok-left" style={{ display:"flex",alignItems:"center",justifyContent:"center",color:"var(--text-muted)" }}>加载中...</div></div></div>}>
      <VideoSalesInner />
    </Suspense>
  );
}
