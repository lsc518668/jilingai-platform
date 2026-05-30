"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import ToolHeader from "@/components/shared/ToolHeader";
import UploadBox from "@/components/shared/UploadBox";
import PromptSection from "@/components/shared/PromptSection";
import OptionGroup from "@/components/shared/OptionGroup";
import GrokFooter from "@/components/shared/GrokFooter";
import HistoryPanel from "@/components/shared/HistoryPanel";

function HandholdInner() {
  const params = useSearchParams();
  const initialPrompt = params.get("prompt") || "";

  const [handType, setHandType] = useState("左手");
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [promptText, setPromptText] = useState(initialPrompt);

  const getParams = () => ({
    prompt: promptText,
    hand_type: handType,
    image_url: uploadedUrls.length > 0 ? uploadedUrls[0] : "",
  });

  return (
    <div className="grok-page">
      <div className="grok-body">
        <div className="grok-left">
          <ToolHeader icon="ri-hand-heart-line" title="手持产品" desc="AI生成手持产品展示图，自然真实的手部姿态" />

          <UploadBox hint="上传产品图片（透明底最佳）" buttonLabel="上传产品图" buttonIcon="ri-shopping-bag-3-line" onUploaded={setUploadedUrls} />

          <PromptSection placeholder="描述手持场景和手部姿态（可选），例如：女性双手捧着产品，白色背景..." label="场景描述（可选）" initialValue={initialPrompt} onChange={setPromptText} />

          <OptionGroup
            icon="ri-hand"
            label="手型选择"
            options={[{ val: "左手" }, { val: "右手" }, { val: "双手" }]}
            onSelect={(v) => setHandType(v)}
          />
          <GrokFooter label="生成展示图" cost={150} icon="ri-hand-heart-line" toolName="handhold" getParams={getParams} />
        </div>
        <HistoryPanel toolName="handhold" />
      </div>
    </div>
  );
}

export default function HandholdPage() {
  return (
    <Suspense fallback={<div className="grok-page"><div className="grok-body"><div className="grok-left" style={{ display:"flex",alignItems:"center",justifyContent:"center",color:"var(--text-muted)" }}>加载中...</div></div></div>}>
      <HandholdInner />
    </Suspense>
  );
}
