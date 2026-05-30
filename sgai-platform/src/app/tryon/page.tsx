"use client";

import { Suspense, useState, useRef, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import ToolHeader from "@/components/shared/ToolHeader";
import GrokFooter from "@/components/shared/GrokFooter";
import HistoryPanel from "@/components/shared/HistoryPanel";
import { uploadFile } from "@/lib/api";

function TryonInner() {
  const personRef = useRef<HTMLInputElement>(null);
  const clothRef = useRef<HTMLInputElement>(null);

  const [personUrl, setPersonUrl] = useState("");
  const [clothUrl, setClothUrl] = useState("");
  const [personPreview, setPersonPreview] = useState("");
  const [clothPreview, setClothPreview] = useState("");

  const handleUpload = useCallback(async (file: File, setUrl: (u: string) => void, setPreview: (u: string) => void) => {
    const preview = URL.createObjectURL(file);
    setPreview(preview);
    try {
      const res = await uploadFile(file);
      if (res.code === 0 && res.data) setUrl(res.data.url);
    } catch (e) { console.error("Upload failed:", e); }
  }, []);

  const getParams = () => ({
    person_url: personUrl,
    cloth_url: clothUrl,
  });

  return (
    <div className="grok-page">
      <div className="grok-body">
        <div className="grok-left">
          <ToolHeader icon="ri-t-shirt-line" title="一键换装" desc="AI虚拟换装体验，上传人物和服装图片即可看到上身效果" />

          <div className="upload-grid">
            <div className="upload-grid-item" onClick={() => personRef.current?.click()}>
              <span className="tag">人物照片</span>
              {personPreview ? (
                <img src={personPreview} alt="人物照片" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 8 }} />
              ) : (
                <>
                  <div className="plus-icon"><i className="ri-user-3-line"></i></div>
                  <div className="t1">上传人物照片</div>
                  <div className="t2">全身或半身正面照最佳</div>
                </>
              )}
              <input ref={personRef} type="file" accept="image/*" hidden onChange={(e) => {
                const f = e.target.files?.[0]; if (f) handleUpload(f, setPersonUrl, setPersonPreview); e.target.value = "";
              }} />
            </div>
            <div className="upload-grid-item" onClick={() => clothRef.current?.click()}>
              <span className="tag">服装图片</span>
              {clothPreview ? (
                <img src={clothPreview} alt="服装图片" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 8 }} />
              ) : (
                <>
                  <div className="plus-icon"><i className="ri-t-shirt-line"></i></div>
                  <div className="t1">上传服装图片</div>
                  <div className="t2">平铺或模特穿着图均可</div>
                </>
              )}
              <input ref={clothRef} type="file" accept="image/*" hidden onChange={(e) => {
                const f = e.target.files?.[0]; if (f) handleUpload(f, setClothUrl, setClothPreview); e.target.value = "";
              }} />
            </div>
          </div>

          <GrokFooter label="开始换装" cost={300} icon="ri-t-shirt-line" toolName="tryon" getParams={getParams} />
        </div>
        <HistoryPanel toolName="tryon" />
      </div>
    </div>
  );
}

export default function TryonPage() {
  return (
    <Suspense fallback={<div className="grok-page"><div className="grok-body"><div className="grok-left" style={{ display:"flex",alignItems:"center",justifyContent:"center",color:"var(--text-muted)" }}>加载中...</div></div></div>}>
      <TryonInner />
    </Suspense>
  );
}
