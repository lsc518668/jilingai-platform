import Link from "next/link";
import type { FeatureCard } from "@/types";

const cards: FeatureCard[] = [
  { src: "/images/feat-1.webp", alt: "功能卡片 1" },
  { src: "/images/feat-2.webp", alt: "建筑室内设计", href: "/design" },
  { src: "/images/feat-3.webp", alt: "AI换装模特", href: "/tryon" },
  { src: "/images/feat-4.webp", alt: "电商视觉设计", href: "/product-note" },
];

export default function FeatureCards() {
  return (
    <div className="feature-cards">
      {cards.map((card, i) =>
        card.href ? (
          <Link key={i} href={card.href} className="feature-card">
            <img src={card.src} alt={card.alt} />
          </Link>
        ) : (
          <div key={i} className="feature-card">
            <img src={card.src} alt={card.alt} />
          </div>
        )
      )}
    </div>
  );
}
