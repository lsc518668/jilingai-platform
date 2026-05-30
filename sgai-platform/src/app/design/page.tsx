"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import ToolHeader from "@/components/shared/ToolHeader";
import UploadBox from "@/components/shared/UploadBox";
import PromptSection from "@/components/shared/PromptSection";
import OptionGroup from "@/components/shared/OptionGroup";
import GrokFooter from "@/components/shared/GrokFooter";
import HistoryPanel from "@/components/shared/HistoryPanel";

function DesignInner() {
  const params = useSearchParams();
  const initialPrompt = params.get("prompt") || "";

  const [roomType, setRoomType] = useState("客厅");
  const [designStyle, setDesignStyle] = useState("现代简约");
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [promptText, setPromptText] = useState(initialPrompt);

  const getParams = () => ({
    prompt: promptText,
    room_type: roomType,
    style: designStyle,
    image_url: uploadedUrls.length > 0 ? uploadedUrls[0] : "",
  });

  return (
    <div className="grok-page">
      <div className="grok-body">
        <div className="grok-left">
          <ToolHeader icon="ri-home-3-line" title="装修设计" desc="AI室内装修设计，一键生成效果图，所见即所得" />
          <div className="design-grid">
            <div className="design-col">
              <UploadBox hint="上传毛坯房或现有房间照片" buttonLabel="上传房间照片" buttonIcon="ri-camera-line" onUploaded={setUploadedUrls} />
            </div>
            <div className="design-col">
              <PromptSection
                placeholder="描述你想要的装修风格和具体需求，例如：现代简约风，浅色系，开放式厨房..."
                label="设计需求"
                initialValue={initialPrompt} onChange={setPromptText}
              />
            </div>
          </div>
          <OptionGroup
            icon="ri-building-2-line"
            label="房间类型"
            options={[{ val: "客厅" }, { val: "卧室" }, { val: "厨房" }, { val: "卫生间" }]}
            onSelect={(v) => setRoomType(v)}
          />
          <OptionGroup
            icon="ri-palette-line"
            label="装修风格"
            options={[{ val: "现代简约" }, { val: "北欧风" }, { val: "日式" }, { val: "新中式" }]}
            onSelect={(v) => setDesignStyle(v)}
          />
          <GrokFooter label="开始设计" cost={300} icon="ri-brush-line" toolName="design" getParams={getParams} />
        </div>
        <HistoryPanel toolName="design" />
      </div>
    </div>
  );
}

export default function DesignPage() {
  return (
    <Suspense fallback={<div className="grok-page"><div className="grok-body"><div className="grok-left" style={{ display:"flex",alignItems:"center",justifyContent:"center",color:"var(--text-muted)" }}>加载中...</div></div></div>}>
      <DesignInner />
    </Suspense>
  );
}
