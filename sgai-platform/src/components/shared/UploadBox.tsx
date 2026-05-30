"use client";

import { useRef, useState, useCallback } from "react";
import { uploadFile } from "@/lib/api";

interface UploadBoxProps {
  formats?: string;
  maxCount?: string;
  hint?: string;
  buttonLabel?: string;
  buttonIcon?: string;
  onSelect?: (files: FileList) => void;
  onUploaded?: (urls: string[]) => void;
}

export default function UploadBox({
  formats = "JPG、PNG、WEBP",
  maxCount,
  hint,
  buttonLabel = "选择图片",
  buttonIcon = "ri-image-line",
  onSelect,
  onUploaded,
}: UploadBoxProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [previews, setPreviews] = useState<string[]>([]);

  const handleFiles = useCallback(async (files: FileList) => {
    if (onSelect) onSelect(files);
    // 立即生成预览 URL（在异步上传之前，防止 File 对象失效）
    const fileArr = Array.from(files);
    const localPreviews = fileArr.map((f) => URL.createObjectURL(f));
    setPreviews((prev) => [...prev, ...localPreviews]);

    const urls: string[] = [];
    setUploading(true);
    for (let i = 0; i < fileArr.length; i++) {
      try {
        const res = await uploadFile(fileArr[i]);
        if (res.code === 0 && res.data) {
          urls.push(res.data.url);
        }
      } catch (e) {
        console.error("Upload failed:", e);
      }
    }
    setUploading(false);
    if (onUploaded && urls.length > 0) onUploaded(urls);
  }, [onSelect, onUploaded]);

  return (
    <div className="upload-box">
      {previews.length > 0 ? (
        <div className="upload-previews">
          {previews.map((url, i) => (
            <div key={i} className="upload-preview-item">
              <img src={url} alt={`预览 ${i + 1}`} />
            </div>
          ))}
        </div>
      ) : (
        <div className="plus-icon"><i className="ri-add-line"></i></div>
      )}
      <div className="t1">{uploading ? "上传中..." : "点击或拖拽上传"}</div>
      <div className="t2">
        支持 {formats}{maxCount ? `，${maxCount}` : ""}
      </div>
      <button className="select-btn" type="button" onClick={() => inputRef.current?.click()} disabled={uploading}>
        <i className={uploading ? "ri-loader-4-line ri-spin" : buttonIcon}></i> {uploading ? "上传中" : buttonLabel}
      </button>
      {hint && <div className="upload-tip">{hint}</div>}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={!!maxCount}
        hidden
        onChange={(e) => {
          const selectedFiles = e.target.files;
          if (selectedFiles && selectedFiles.length > 0) {
            // 提前转为数组，防止 e.target.value="" 后 FileList 失效
            const fileList = selectedFiles;
            handleFiles(fileList);
          }
          e.target.value = "";
        }}
      />
    </div>
  );
}
