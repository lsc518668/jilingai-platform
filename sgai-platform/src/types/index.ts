// ══════════════════════════════════════
// 极灵AI — TypeScript Types
// ══════════════════════════════════════

export interface MenuItem {
  id: string;
  icon: string;
  label: string;
  desc?: string;
  tag?: string;
  tagType?: "brand" | "new" | "hot" | "fire";
  href: string;
  compact?: boolean;
}

export interface MenuGroup {
  id: string;
  icon: string;
  label: string;
  items: MenuItem[];
}

export interface BannerSlide {
  src: string;
  alt: string;
}

export interface FeatureCard {
  src: string;
  alt: string;
  href?: string;
}

export interface GalleryItem {
  id: string;
  src: string;
  alt?: string;
  tag: string;
  title: string;
  isVideo?: boolean;
}

export interface GalleryTag {
  id: string;
  label: string;
}
