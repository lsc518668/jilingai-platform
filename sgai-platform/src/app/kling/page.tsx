"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import ToolHeader from "@/components/shared/ToolHeader";
import UploadBox from "@/components/shared/UploadBox";
import PromptSection from "@/components/shared/PromptSection";
import OptionGroup from "@/components/shared/OptionGroup";
import GrokFooter from "@/components/shared/GrokFooter";
import HistoryPanel from "@/components/shared/HistoryPanel";

function KlingInner() {
  const params = useSearchParams();
  const initialPrompt = params.get("prompt") || "";

  const [promptText, setPromptText] = useState(initialPrompt);
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [generateMode, setGenerateMode] = useState("标准");
  const [duration, setDuration] = useState("5s");
  const [hasSound, setHasSound] = useState(true);
  const [generateCount, setGenerateCount] = useState("1");
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);

  const getParams = () => ({
    prompt: promptText,
    aspect_ratio: aspectRatio,
    generate_mode: generateMode,
    duration: duration,
    has_sound: hasSound,
    generate_count: generateCount,
    image_url: uploadedUrls.length > 0 ? uploadedUrls[0] : "",
  });

  return (
    <div className="grok-page">
      <div className="grok-body">
        <div className="grok-left">
          <ToolHeader icon="ri-video-line" title="可灵视频" desc="可灵视频生成，创意无限，高清超清画质" />
          <UploadBox hint="建议使用清晰的图片或视频作为参考" onUploaded={setUploadedUrls} />
          <PromptSection
            placeholder="请描述你想要的视频内容，例如：一只可爱的橘猫在窗台上晒太阳..."
            initialValue={initialPrompt}
            onChange={setPromptText}
          />
          <OptionGroup
            icon="ri-aspect-ratio-line"
            label="视频比例"
            options={[{ val: "16:9" }, { val: "9:16" }, { val: "1:1" }]}
            onSelect={(v) => setAspectRatio(v)}
          />
          <OptionGroup icon="ri-settings-3-line" label="生成模式" options={[{ val: "标准" }]} onSelect={(v) => setGenerateMode(v)} />
          <div className="section">
            <div className="section-label">
              <span className="label-icon"><i className="ri-time-line"></i></span>视频时长
            </div>
            <div className="duration-tabs">
              {["5s", "10s"].map((d, i) => (
                <button key={i} type="button" className={`duration-tab ${duration === d ? "active" : ""}`} onClick={() => setDuration(d)}>{d}</button>
              ))}
            </div>
          </div>
          <div className="section">
            <div className="toggle-row">
              <span><i className="ri-volume-up-line" style={{ marginRight: 6, color: "var(--tenant-primary)" }}></i>匹配声音</span>
              <button type="button" className={`toggle-switch ${hasSound ? "on" : ""}`} onClick={() => setHasSound(!hasSound)} />
            </div>
          </div>
          <OptionGroup
            icon="ri-stack-line"
            label="生成数量"
            options={[{ val: "1" }, { val: "3", desc: "3条" }, { val: "5", desc: "5条" }, { val: "10", desc: "10条" }]}
            onSelect={(v) => setGenerateCount(v)}
          />
          <GrokFooter label="开始生成" cost={500} toolName="kling" getParams={getParams} />
        </div>
        <HistoryPanel toolName="kling" />
      </div>
    </div>
  );
}

export default function KlingPage() {
  return (
    <Suspense fallback={<div className="grok-page"><div className="grok-body"><div className="grok-left" style={{ display:"flex",alignItems:"center",justifyContent:"center",color:"var(--text-muted)" }}>加载中...</div></div></div>}>
      <KlingInner />
    </Suspense>
  );
}
