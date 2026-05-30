"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import * as api from "@/lib/api";

/* ════════ Gallery Item Types ════════ */
interface GalleryItem {
  id: string;
  src: string;
  tag: string;
  title: string;
  isVideo?: boolean;
  usageCount?: number;
  fullPrompt?: string;
  refImages?: { src: string; label: string }[];
  bottomTags?: string[];
  modelTag?: string;
}

/* ════════ 三个下拉菜单的配置 ════════ */
interface DropdownOption {
  label: string;
  tag: string;
}

const dropdownConfig: Record<string, { label: string; options: DropdownOption[] }> = {
  images: {
    label: "图片创作",
    options: [
      { label: "Image生成", tag: "图片生成" },
      { label: "Banana作图", tag: "智能作图" },
      { label: "电商笔记", tag: "电商笔记" },
      { label: "装修设计", tag: "图片生成" },
    ],
  },
  videos: {
    label: "视频创作",
    options: [
      { label: "可灵视频", tag: "视频生成" },
      { label: "即梦2.0", tag: "创意视频" },
      { label: "视频换人", tag: "视频生成" },
      { label: "视频口播带货", tag: "视频口播" },
      { label: "爆款复刻", tag: "爆款复刻" },
    ],
  },
  more: {
    label: "更多工具",
    options: [
      { label: "局部编辑", tag: "局部编辑" },
      { label: "一键仿图", tag: "一键仿图" },
      { label: "手持产品", tag: "手持产品" },
      { label: "一键换装", tag: "一键换装" },
    ],
  },
};

/* ════════ Tag → Route mapping ════════ */
const tagRouteMap: Record<string, string> = {
  "图片生成": "/gpt-image",
  "视频生成": "/kling",
  "创意视频": "/jimeng",
  "智能作图": "/banana",
  "视频换人": "/wanxiang",
  "装修设计": "/design",
};

export default function GallerySection() {
  const router = useRouter();
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<GalleryItem | null>(null);

  /* 当前选中的标签（为空 = 全部） */
  const [activeTag, setActiveTag] = useState("");
  const [activeTagLabel, setActiveTagLabel] = useState("");

  /* 分页 */
  const PAGE_SIZE = 20;
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [total, setTotal] = useState(0);
  const pageRef = useRef(1);
  const hasMoreRef = useRef(true);
  const loadingMoreRef = useRef(false);

  /* 下拉菜单打开状态 */
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  /* ════════ 加载数据 ════════ */
  const loadItems = useCallback(
    async (p: number, tag: string, searchText: string, append: boolean) => {
      if (p === 1) {
        setLoading(true);
        setItems([]);
      } else {
        setLoadingMore(true);
        loadingMoreRef.current = true;
      }
      try {
        const r = await api.getGalleryList({
          tag: tag || undefined,
          search: searchText || undefined,
          page: p,
          pageSize: PAGE_SIZE,
        });
        if (r.code === 0 && r.data) {
          const newItems = r.data.list as GalleryItem[];
          setItems((prev) => (append ? [...prev, ...newItems] : newItems));
          setTotal(r.data.total);
          const more = p * PAGE_SIZE < r.data.total;
          setHasMore(more);
          hasMoreRef.current = more;
        }
      } catch {
        /* keep existing */
      } finally {
        setLoading(false);
        setLoadingMore(false);
        loadingMoreRef.current = false;
      }
    },
    [],
  );

  /* tag 或 search 变化时重置并重新加载 */
  useEffect(() => {
    pageRef.current = 1;
    hasMoreRef.current = true;
    setPage(1);
    setHasMore(true);
    loadItems(1, activeTag, search, false);
  }, [activeTag, search, loadItems]);

  /* 同步 ref */
  useEffect(() => { pageRef.current = page; }, [page]);

  /* 滚动触发加载更多 */
  useEffect(() => {
    const scrollRoot = document.querySelector(".home-main") || document.querySelector(".route-page");
    if (!scrollRoot) return;
    const handleScroll = () => {
      if (!hasMoreRef.current || loadingMoreRef.current) return;
      const { scrollTop, scrollHeight, clientHeight } = scrollRoot;
      if (scrollHeight - scrollTop - clientHeight < 300) {
        const p = pageRef.current + 1;
        pageRef.current = p;
        setPage(p);
        loadItems(p, activeTag, search, true);
      }
    };
    scrollRoot.addEventListener("scroll", handleScroll, { passive: true });
    return () => scrollRoot.removeEventListener("scroll", handleScroll);
  }, [activeTag, search, loadItems]);

  /* 初始加载更多：内容不足一屏时自动补数据 */
  useEffect(() => {
    if (loading || loadingMore || items.length === 0) return;
    const scrollRoot = document.querySelector(".home-main") || document.querySelector(".route-page");
    if (!scrollRoot) return;
    if (scrollRoot.scrollHeight <= scrollRoot.clientHeight && hasMoreRef.current) {
      const p = pageRef.current + 1;
      pageRef.current = p;
      setPage(p);
      loadItems(p, activeTag, search, true);
    }
  }, [items.length, loading]);

  /* ════════ 辅助函数 ════════ */
  function getRoute(item: GalleryItem): string {
    return tagRouteMap[item.tag] || "/gpt-image";
  }

  function handleUsePrompt(item: GalleryItem) {
    const route = getRoute(item);
    const params = new URLSearchParams();
    if (item.fullPrompt) params.set("prompt", item.fullPrompt);
    if (item.refImages && item.refImages.length > 0) {
      params.set("ref_image", item.refImages[0].src);
    }
    setDetail(null);
    router.push(params.toString() ? `${route}?${params}` : route);
  }

  function handleDropdownSelect(tag: string, label: string) {
    setActiveTag(tag);
    setActiveTagLabel(label);
    setOpenDropdown(null);
  }

  /* 点击外部关闭下拉 */
  useEffect(() => {
    if (!openDropdown) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".gallery-dropdown")) setOpenDropdown(null);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [openDropdown]);

  return (
    <>
      {/* ═══ 顶部：标题 + 搜索 + 三个下拉 ═══ */}
      <div className="gallery-header">
        <h2>提示词广场</h2>
        <div className="gallery-search">
          <input
            type="text"
            placeholder="搜索风格或场景描述..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <i className="ri-search-line"></i>
        </div>
      </div>

      <div className="gallery-tags">
        {/* 全部 */}
        <button
          type="button"
          className={`gallery-tag ${activeTag === "" ? "active" : ""}`}
          onClick={() => { setActiveTag(""); setActiveTagLabel(""); }}
        >
          全部
        </button>

        {/* 三个下拉 */}
        {Object.entries(dropdownConfig).map(([key, group]) => (
          <div key={key} className="gallery-dropdown">
            <button
              type="button"
              className={`gallery-tag gallery-tag-dropdown ${openDropdown === key ? "active" : ""}`}
              onClick={() => setOpenDropdown(openDropdown === key ? null : key)}
            >
              {activeTagLabel && group.options.some((o) => o.tag === activeTag)
                ? activeTagLabel
                : group.label}
              <i className={`ri-arrow-${openDropdown === key ? "up" : "down"}-s-line`}></i>
            </button>
            {openDropdown === key && (
              <div className="gallery-dropdown-menu">
                {group.options.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    className={`gallery-dropdown-item ${activeTag === opt.tag ? "selected" : ""}`}
                    onClick={() => handleDropdownSelect(opt.tag, opt.label)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* ═══ 画廊网格 ═══ */}
      <div className="gallery-grid">
        {loading && (
          <div className="empty-state" style={{ gridColumn: "1 / -1" }}>
            <p>加载中...</p>
          </div>
        )}
        {!loading && items.length === 0 && (
          <div className="empty-state" style={{ gridColumn: "1 / -1" }}>
            <p>暂无作品</p>
          </div>
        )}
        {items.map((item) => (
          <article
            key={item.id}
            className="gallery-item"
            onClick={() => setDetail(item)}
          >
            <div className="tag">{item.tag}</div>
            {item.isVideo && (
              <div className="video-tag">
                <i className="ri-play-fill"></i> 视频
              </div>
            )}
            {item.isVideo ? (
              <video src={item.src} muted loop playsInline autoPlay preload="metadata" />
            ) : (
              <img src={item.src} alt={item.title} loading="lazy" />
            )}
            <div className="info">
              <div className="title">{item.title}</div>
            </div>
          </article>
        ))}
        {loadingMore && (
          <div className="empty-state" style={{ gridColumn: "1 / -1" }}>
            <p>加载更多...</p>
          </div>
        )}
      </div>

      {/* 已加载提示 */}
      {!loading && !loadingMore && !hasMore && items.length > 0 && (
        <div className="gallery-end-hint">共 {total} 条，已全部加载</div>
      )}

      {/* ═══ Gallery Detail Modal ═══ */}
      {detail && (
        <div className="gallery-modal-overlay" onClick={() => setDetail(null)}>
          <div className="gallery-modal" onClick={(e) => e.stopPropagation()}>
            <button className="gallery-modal-close" type="button" onClick={() => setDetail(null)}>
              <i className="ri-close-line"></i>
            </button>
            <div className="gallery-modal-left">
              {detail.isVideo ? (
                <video src={detail.src} controls muted playsInline />
              ) : (
                <img src={detail.src} alt={detail.title} />
              )}
            </div>
            <div className="gallery-modal-right">
              <div className="gallery-modal-header">
                <h2>{detail.title}</h2>
                <div className="gallery-modal-tags">
                  <span className="gallery-modal-tag">{detail.tag}</span>
                  {detail.modelTag && (
                    <span className="gallery-modal-tag blue">{detail.modelTag}</span>
                  )}
                </div>
              </div>
              {detail.usageCount != null && (
                <div className="gallery-info-section">
                  <div className="gallery-info-label">
                    <span><i className="ri-fire-line"></i> 使用次数</span>
                    <span>{detail.usageCount} 次</span>
                  </div>
                </div>
              )}
              {detail.fullPrompt && (
                <div className="gallery-info-section">
                  <div className="gallery-info-label">完整提示词</div>
                  <div className="gallery-prompt-box">
                    <p className="gallery-prompt-text">{detail.fullPrompt}</p>
                  </div>
                </div>
              )}
              {detail.refImages && detail.refImages.length > 0 && (
                <div className="gallery-info-section">
                  <div className="gallery-info-label">
                    输入资源 <span>{detail.refImages.length} 个</span>
                  </div>
                  <div className="gallery-ref-imgs">
                    {detail.refImages.map((ref, i) => (
                      <div key={i} className="gallery-ref-img-wrap">
                        <div className="gallery-ref-img"><img src={ref.src} alt={ref.label} /></div>
                        <div className="gallery-ref-label">{ref.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {detail.bottomTags && detail.bottomTags.length > 0 && (
                <div className="gallery-bottom-tags">
                  {detail.bottomTags.map((t, i) => <span key={i} className="gallery-bottom-tag">{t}</span>)}
                </div>
              )}
              <button className="gallery-use-btn" type="button" onClick={() => handleUsePrompt(detail)}>
                <i className="ri-magic-line"></i> 使用此提示词创作
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
