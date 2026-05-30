"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import ToolHeader from "@/components/shared/ToolHeader";
import UploadBox from "@/components/shared/UploadBox";
import PromptSection from "@/components/shared/PromptSection";
import OptionGroup from "@/components/shared/OptionGroup";
import GrokFooter from "@/components/shared/GrokFooter";
import HistoryPanel from "@/components/shared/HistoryPanel";

const templates = [
  { name: "写实摄影", img: "/images/feat-1.webp" },
  { name: "动漫风格", img: "/images/feat-2.webp" },
  { name: "3D渲染", img: "/images/feat-3.webp" },
  { name: "扁平插画", img: "/images/feat-4.webp" },
  { name: "水彩风格", img: "/images/feat-1.webp" },
  { name: "素描线稿", img: "/images/feat-2.webp" },
  { name: "油画质感", img: "/images/feat-3.webp" },
  { name: "像素艺术", img: "/images/feat-4.webp" },
  { name: "赛博朋克", img: "/images/feat-1.webp" },
  { name: "水墨国风", img: "/images/feat-2.webp" },
  { name: "极简主义", img: "/images/feat-3.webp" },
  { name: "复古胶片", img: "/images/feat-4.webp" },
];

function BananaInner() {
  const params = useSearchParams();
  const initialPrompt = params.get("prompt") || "";

  const [model, setModel] = useState("图片增强版");
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [aspectRatio, setAspectRatio] = useState("1:1");
  const [generateCount, setGenerateCount] = useState("1");
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [promptText, setPromptText] = useState(initialPrompt);

  const getParams = () => ({
    prompt: promptText,
    model: model,
    style_template: selectedTemplate,
    aspect_ratio: aspectRatio,
    generate_count: generateCount,
    image_url: uploadedUrls.length > 0 ? uploadedUrls[0] : "",
  });

  return (
    <div className="grok-page">
      <div className="grok-body">
        <div className="grok-left">
          <ToolHeader icon="ri-image-edit-line" title="Banana作图" desc="Banana高质量图片生成，支持多种风格模板" />
          <OptionGroup
            icon="ri-stack-line"
            label="模型选择"
            variant="model-tab"
            options={[{ val: "图片增强版", desc: "更高画质" }, { val: "经典版", desc: "快速出图" }]}
            onSelect={(v) => setModel(v)}
          />
          <UploadBox hint="参考图片可帮助AI更好地理解你的需求" onUploaded={setUploadedUrls} />
          <PromptSection
            placeholder="请描述你想要的图片内容和风格，例如：一位穿着汉服的少女站在樱花树下..."
            initialValue={initialPrompt} onChange={setPromptText}
          />
          <div className="tpl-section">
            <div className="section-label">
              <span className="label-icon"><i className="ri-palette-line"></i></span>风格模板（可选）
            </div>
            <div className="template-grid">
              {templates.map((tpl, i) => (
                <div key={i} className={`template-item ${selectedTemplate === tpl.name ? "active" : ""}`} onClick={() => setSelectedTemplate(selectedTemplate === tpl.name ? "" : tpl.name)}>
                  <img src={tpl.img} alt={tpl.name} />
                  <div className="tpl-name">{tpl.name}</div>
                </div>
              ))}
            </div>
          </div>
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
          <GrokFooter label="开始生成" cost={30} toolName="banana" getParams={getParams} />
        </div>
        <HistoryPanel toolName="banana" />
      </div>
    </div>
  );
}

export default function BananaPage() {
  return (
    <Suspense fallback={<div className="grok-page"><div className="grok-body"><div className="grok-left" style={{ display:"flex",alignItems:"center",justifyContent:"center",color:"var(--text-muted)" }}>加载中...</div></div></div>}>
      <BananaInner />
    </Suspense>
  );
}
