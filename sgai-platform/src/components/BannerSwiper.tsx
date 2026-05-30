"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { getBanners } from "@/lib/api";
import type { GalleryItem } from "@/lib/api";

const BANNER_IMAGES = [
  { src: "/images/banner-1.png", title: "" },
  { src: "/images/banner-2.png", title: "" },
  { src: "/images/banner-3.png", title: "" },
];

export default function BannerSwiper() {
  const [videos, setVideos] = useState<GalleryItem[]>([]);
  const [imgIdx, setImgIdx] = useState(0);
  const [vidIdx, setVidIdx] = useState(0);
  const imgTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const vidTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [imgPaused, setImgPaused] = useState(false);
  const [vidPaused, setVidPaused] = useState(false);
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());

  // Load video data
  useEffect(() => {
    getBanners().then((r) => {
      if (r.code === 0 && r.data) {
        setVideos(r.data.videos || []);
      }
    }).catch(() => {});
  }, []);

  // Image auto-play
  useEffect(() => {
    if (imgTimerRef.current) clearInterval(imgTimerRef.current);
    if (BANNER_IMAGES.length <= 1 || imgPaused) return;
    imgTimerRef.current = setInterval(() => {
      setImgIdx((p) => (p + 1) % BANNER_IMAGES.length);
    }, 4000);
    return () => { if (imgTimerRef.current) clearInterval(imgTimerRef.current); };
  }, [imgPaused]);

  // Video auto-play
  useEffect(() => {
    if (vidTimerRef.current) clearInterval(vidTimerRef.current);
    if (videos.length <= 1 || vidPaused) return;
    vidTimerRef.current = setInterval(() => {
      setVidIdx((p) => (p + 1) % videos.length);
    }, 10000);
    return () => { if (vidTimerRef.current) clearInterval(vidTimerRef.current); };
  }, [videos.length, vidPaused]);

  // Control video playback: play active, pause others
  useEffect(() => {
    videos.forEach((item, i) => {
      const el = videoRefs.current.get(item.id);
      if (!el) return;
      if (i === vidIdx && !vidPaused) {
        el.play().catch(() => {});
      } else {
        el.pause();
      }
    });
  }, [vidIdx, vidPaused, videos]);

  // Compute video container width from aspect ratio (height = 260px)
  const activeVideo = videos[vidIdx];
  const [rw, rh] = (activeVideo?.aspectRatio || '16:9').split(':').map(Number);
  const videoWidth = rh > 0 ? Math.round(260 * rw / rh) : 260;

  // Ref callback to store video elements
  const setVideoRef = useCallback((id: string) => (el: HTMLVideoElement | null) => {
    if (el) videoRefs.current.set(id, el);
    else videoRefs.current.delete(id);
  }, []);

  return (
    <div className="banner-row">
      {/* Image Carousel */}
      <div
        className="banner-swiper"
        onMouseEnter={() => setImgPaused(true)}
        onMouseLeave={() => setImgPaused(false)}
      >
        <div className="swiper-container">
          <div
            className="swiper-wrapper"
            style={{ transform: `translateX(-${imgIdx * 100}%)` }}
          >
            {BANNER_IMAGES.map((item, i) => (
              <div key={i} className="swiper-slide">
                <img src={item.src} alt={item.title} loading="lazy" />
              </div>
            ))}
          </div>
          <div className="swiper-pagination">
            {BANNER_IMAGES.map((_, i) => (
              <button
                key={i}
                type="button"
                className={`swiper-dot ${i === imgIdx ? "active" : ""}`}
                onClick={() => setImgIdx(i)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Video Carousel */}
      <div
        className="banner-swiper"
        style={{ flex: '0 0 auto', width: videoWidth, transition: 'width 0.4s ease' }}
        onMouseEnter={() => setVidPaused(true)}
        onMouseLeave={() => setVidPaused(false)}
      >
        <div className="swiper-container" style={{ height: '260px' }}>
          <div
            className="swiper-wrapper"
            style={{ transform: `translateX(-${vidIdx * 100}%)` }}
          >
            {videos.length === 0 ? (
              <div className="swiper-slide">
                <div className="banner-empty">
                  <i className="ri-video-line"></i>
                  <p>暂无视频</p>
                </div>
              </div>
            ) : videos.map((item, i) => (
              <div key={item.id} className="swiper-slide">
                <video
                  ref={setVideoRef(item.id)}
                  src={item.src}
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  className="banner-video"
                />
                <div className="swiper-slide-title">{item.title}</div>
              </div>
            ))}
          </div>
          {videos.length > 1 && (
            <div className="swiper-pagination">
              {videos.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  className={`swiper-dot ${i === vidIdx ? "active" : ""}`}
                  onClick={() => setVidIdx(i)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
