"use client";

import { Suspense, useState, useRef, useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import ToolHeader from "@/components/shared/ToolHeader";
import PromptSection from "@/components/shared/PromptSection";
import OptionGroup from "@/components/shared/OptionGroup";
import GrokFooter from "@/components/shared/GrokFooter";
import HistoryPanel from "@/components/shared/HistoryPanel";
import { uploadFile } from "@/lib/api";

function WanxiangInner() {
  const params = useSearchParams();
  const initialPrompt = params.get("prompt") || "";
  const videoRef = useRef<HTMLInputElement>(null);
  const faceRef = useRef<HTMLInputElement>(null);

  const [swapType, setSwapType] = useState("换脸");
  const [quality, setQuality] = useState("标准");
  const [promptText, setPromptText] = useState(initialPrompt);
  const [videoUrl, setVideoUrl] = useState("");
  const [faceUrl, setFaceUrl] = useState("");
  const [videoPreview, setVideoPreview] = useState("");
  const [facePreview, setFacePreview] = useState("");
  const [uploading, setUploading] = useState("");

  const handleUpload = useCallback(async (file: File, setUrl: (u: string) => void, setPreview: (u: string) => void, label: string) => {
    const preview = URL.createObjectURL(file);
    setPreview(preview);
    setUploading(label);
    try {
      const res = await uploadFile(file);
      if (res.code === 0 && res.data) setUrl(res.data.url);
    } catch (e) { console.error("Upload failed:", e); }
    setUploading("");
  }, []);

  const promptBytes = useMemo(() => new TextEncoder().encode(promptText).length, [promptText]);
  const promptTooLong = promptBytes > 2500;

  const getParams = () => ({
    prompt: promptText,
    swap_type: swapType,
    quality: quality === "标准" ? "std" : "pro",
    video_url: videoUrl,
    face_url: faceUrl,
  });

  return (
    <div className="grok-page">
      <div className="grok-body">
        <div className="grok-left">
          <ToolHeader icon="ri-user-shared-line" title="视频换人" desc="支持视频换脸、换人、换动作，效果自然逼真" />
          <div className="upload-grid">
            <div className="upload-grid-item" onClick={() => videoRef.current?.click()}>
              <span className="tag">原视频</span>
              {videoPreview ? (
                <video src={videoPreview} controls style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 8 }} />
              ) : (
                <>
                  <div className="plus-icon"><i className="ri-video-upload-line"></i></div>
                  <div className="t1">{uploading === "video" ? "上传中..." : "上传原视频"}</div>
                  <div className="t2">MP4、MOV，最大500MB</div>
                </>
              )}
              <input ref={videoRef} type="file" accept="video/*" hidden onChange={(e) => {
                const f = e.target.files?.[0]; if (f) handleUpload(f, setVideoUrl, setVideoPreview, "video"); e.target.value = "";
              }} />
            </div>
            <div className="upload-grid-item" onClick={() => faceRef.current?.click()}>
              <span className="tag">人脸图片</span>
              {facePreview ? (
                <img src={facePreview} alt="人脸照片" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 8 }} />
              ) : (
                <>
                  <div className="plus-icon"><i className="ri-user-smile-line"></i></div>
                  <div className="t1">{uploading === "face" ? "上传中..." : "上传人脸照片"}</div>
                  <div className="t2">JPG、PNG，正面清晰照</div>
                </>
              )}
              <input ref={faceRef} type="file" accept="image/*" hidden onChange={(e) => {
                const f = e.target.files?.[0]; if (f) handleUpload(f, setFaceUrl, setFacePreview, "face"); e.target.value = "";
              }} />
            </div>
          </div>
          <PromptSection
            placeholder="可选项：补充描述视频中的动作或场景要求..."
            label="补充描述（可选）"
            initialValue={initialPrompt} onChange={setPromptText}
          />
          {promptText.length > 0 && (
            <div style={{ fontSize: 12, color: promptTooLong ? '#ef4444' : 'var(--text-muted)', marginTop: -8, marginBottom: 8, textAlign: 'right' }}>
              {promptBytes} / 2500 字节
            </div>
          )}
          <OptionGroup
            icon="ri-user-shared-line"
            label="换人类型"
            options={[{ val: "换脸" }, { val: "换人" }, { val: "换动作" }]}
            onSelect={(v) => setSwapType(v)}
          />
          <OptionGroup
            icon="ri-hd-line"
            label="视频质量"
            options={[{ val: "标准" }, { val: "高清" }]}
            onSelect={(v) => setQuality(v)}
          />
          <GrokFooter
            label="开始生成" cost={600} icon="ri-user-shared-line" toolName="wanxiang" getParams={getParams}
            disabled={promptTooLong}
            disabledHint={promptTooLong ? `提示词 ${promptBytes} 字节，超过 2500 字节限制，请精简后提交` : undefined}
          />
        </div>
        <HistoryPanel toolName="wanxiang" />
      </div>
    </div>
  );
}

export default function WanxiangPage() {
  return (
    <Suspense fallback={<div className="grok-page"><div className="grok-body"><div className="grok-left" style={{ display:"flex",alignItems:"center",justifyContent:"center",color:"var(--text-muted)" }}>加载中...</div></div></div>}>
      <WanxiangInner />
    </Suspense>
  );
}
