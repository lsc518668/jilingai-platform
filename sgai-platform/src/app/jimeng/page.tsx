"use client";

import { Suspense, useState, useRef, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import ToolHeader from "@/components/shared/ToolHeader";
import PromptSection from "@/components/shared/PromptSection";
import OptionGroup from "@/components/shared/OptionGroup";
import GrokFooter from "@/components/shared/GrokFooter";
import HistoryPanel from "@/components/shared/HistoryPanel";
import { uploadFile } from "@/lib/api";

function JimengInner() {
  const params = useSearchParams();
  const initialPrompt = params.get("prompt") || "";
  const frame1Ref = useRef<HTMLInputElement>(null);
  const frame2Ref = useRef<HTMLInputElement>(null);

  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [quality, setQuality] = useState("480P");
  const [duration, setDuration] = useState("5s");
  const [generateCount, setGenerateCount] = useState("1");
  const [promptText, setPromptText] = useState(initialPrompt);
  const [frame1Url, setFrame1Url] = useState("");
  const [frame2Url, setFrame2Url] = useState("");
  const [frame1Preview, setFrame1Preview] = useState("");
  const [frame2Preview, setFrame2Preview] = useState("");

  const handleFrameUpload = useCallback(async (file: File, setUrl: (u: string) => void, setPreview: (u: string) => void) => {
    const preview = URL.createObjectURL(file);
    setPreview(preview);
    try {
      const res = await uploadFile(file);
      if (res.code === 0 && res.data) setUrl(res.data.url);
    } catch (e) { console.error("Upload failed:", e); }
  }, []);

  const getParams = () => ({
    prompt: promptText,
    aspect_ratio: aspectRatio,
    quality: quality,
    duration: duration,
    generate_count: generateCount,
    first_frame: frame1Url,
    last_frame: frame2Url,
  });

  return (
    <div className="grok-page">
      <div className="grok-body">
        <div className="grok-left">
          <ToolHeader icon="ri-movie-2-line" title="即梦2.0" desc="Seedance视频生成，支持首尾帧控制，画质更高清，速度更快" />
          <div className="keyframe-bar">
            <span><i className="ri-film-line" style={{ marginRight: 6, color: "var(--tenant-primary)" }}></i>关键帧模式</span>
            <button type="button" className="toggle-switch on" />
            <span style={{ color: "var(--text-muted)", fontSize: 12 }}>开启后可分别上传首帧和尾帧图片</span>
          </div>
          <div className="upload-grid">
            <div className="upload-grid-item" onClick={() => frame1Ref.current?.click()}>
              <span className="tag">首帧</span>
              {frame1Preview ? (
                <img src={frame1Preview} alt="首帧" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 8 }} />
              ) : (
                <>
                  <div className="plus-icon"><i className="ri-add-line"></i></div>
                  <div className="t1">上传首帧图片</div>
                  <div className="t2">JPG、PNG、WEBP</div>
                </>
              )}
              <input ref={frame1Ref} type="file" accept="image/*" hidden onChange={(e) => {
                const f = e.target.files?.[0]; if (f) handleFrameUpload(f, setFrame1Url, setFrame1Preview); e.target.value = "";
              }} />
            </div>
            <div className="upload-grid-item" onClick={() => frame2Ref.current?.click()}>
              <span className="tag">尾帧</span>
              {frame2Preview ? (
                <img src={frame2Preview} alt="尾帧" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 8 }} />
              ) : (
                <>
                  <div className="plus-icon"><i className="ri-add-line"></i></div>
                  <div className="t1">上传尾帧图片</div>
                  <div className="t2">JPG、PNG、WEBP</div>
                </>
              )}
              <input ref={frame2Ref} type="file" accept="image/*" hidden onChange={(e) => {
                const f = e.target.files?.[0]; if (f) handleFrameUpload(f, setFrame2Url, setFrame2Preview); e.target.value = "";
              }} />
            </div>
          </div>
          <PromptSection
            placeholder="请描述你想要生成的视频内容和动作..."
            initialValue={initialPrompt} onChange={setPromptText}
          />
          <OptionGroup
            icon="ri-aspect-ratio-line"
            label="视频比例"
            options={[{ val: "9:16" }, { val: "16:9" }, { val: "21:9" }, { val: "4:3" }, { val: "3:4" }, { val: "1:1" }]}
            onSelect={(v) => setAspectRatio(v)}
          />
          <OptionGroup icon="ri-hd-line" label="视频质量" options={[{ val: "480P" }, { val: "720P" }]} onSelect={(v) => setQuality(v)} />
          <div className="section">
            <div className="section-label">
              <span className="label-icon"><i className="ri-time-line"></i></span>视频时长
            </div>
            <div className="duration-tabs">
              {["5s", "10s", "15s"].map((d, i) => (
                <button key={i} type="button" className={`duration-tab ${duration === d ? "active" : ""}`} onClick={() => setDuration(d)}>{d}</button>
              ))}
            </div>
          </div>
          <OptionGroup
            icon="ri-stack-line"
            label="生成数量"
            options={[{ val: "1" }, { val: "3", desc: "3条" }, { val: "5", desc: "5条" }, { val: "10", desc: "10条" }]}
            onSelect={(v) => setGenerateCount(v)}
          />
          <GrokFooter label="开始生成" cost={520} toolName="jimeng" getParams={getParams} />
        </div>
        <HistoryPanel toolName="jimeng" />
      </div>
    </div>
  );
}

export default function JimengPage() {
  return (
    <Suspense fallback={<div className="grok-page"><div className="grok-body"><div className="grok-left" style={{ display:"flex",alignItems:"center",justifyContent:"center",color:"var(--text-muted)" }}>加载中...</div></div></div>}>
      <JimengInner />
    </Suspense>
  );
}
