"use client";

import { Suspense, useState, useRef, useCallback } from "react";
import ToolHeader from "@/components/shared/ToolHeader";
import GrokFooter from "@/components/shared/GrokFooter";
import HistoryPanel from "@/components/shared/HistoryPanel";
import { uploadFile } from "@/lib/api";

function HotcopyInner() {
  const videoRef = useRef<HTMLInputElement>(null);
  const [duration, setDuration] = useState("10s");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoPreview, setVideoPreview] = useState("");
  const [uploading, setUploading] = useState(false);

  const handleVideoUpload = useCallback(async (file: File) => {
    const preview = URL.createObjectURL(file);
    setVideoPreview(preview);
    setUploading(true);
    try {
      const res = await uploadFile(file);
      if (res.code === 0 && res.data) setVideoUrl(res.data.url);
    } catch (e) { console.error("Upload failed:", e); }
    setUploading(false);
  }, []);

  const getParams = () => ({
    duration: duration,
    video_url: videoUrl,
  });

  return (
    <div className="grok-page">
      <div className="grok-body">
        <div className="grok-left">
          <ToolHeader icon="ri-fire-line" title="爆款复刻" desc="上传视频自动分析风格和节奏，一键复刻爆款" />

          <div className="hotcopy-upload-box" onClick={() => { if (!uploading) videoRef.current?.click(); }}>
            {videoPreview ? (
              <video src={videoPreview} controls style={{ width: "100%", height: 160, objectFit: "cover", borderRadius: 8 }} />
            ) : (
              <>
                <div className="big-icon"><i className="ri-video-upload-line"></i></div>
                <div className="t1">{uploading ? "上传中..." : "点击上传参考视频"}</div>
                <div className="t2">支持 MP4、MOV 格式，最大 50MB</div>
              </>
            )}
            <button className="select-btn" type="button" disabled={uploading}>
              <i className={uploading ? "ri-loader-4-line ri-spin" : "ri-upload-cloud-line"}></i> {uploading ? "上传中" : "选择视频"}
            </button>
            <input ref={videoRef} type="file" accept="video/mp4,video/quicktime,video/webm" hidden onChange={(e) => {
              const f = e.target.files?.[0]; if (f) handleVideoUpload(f); e.target.value = "";
            }} />
          </div>

          <div className="section">
            <div className="section-label">
              <span className="label-icon"><i className="ri-time-line"></i></span>生成时长
            </div>
            <div className="duration-tabs">
              {["10s", "15s", "25s", "不限"].map((d, i) => (
                <button key={i} type="button" className={`duration-tab ${duration === d ? "active" : ""}`} onClick={() => setDuration(d)}>{d}</button>
              ))}
            </div>
          </div>
          <GrokFooter label="开始复刻" cost={20} icon="ri-fire-line" toolName="hotcopy" getParams={getParams} />
        </div>
        <HistoryPanel toolName="hotcopy" />
      </div>
    </div>
  );
}

export default function HotcopyPage() {
  return (
    <Suspense fallback={<div className="grok-page"><div className="grok-body"><div className="grok-left" style={{ display:"flex",alignItems:"center",justifyContent:"center",color:"var(--text-muted)" }}>加载中...</div></div></div>}>
      <HotcopyInner />
    </Suspense>
  );
}
