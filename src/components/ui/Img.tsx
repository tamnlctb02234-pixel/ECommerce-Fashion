"use client";
import { useState } from "react";

// Ảnh thật từ nguồn. Nếu ảnh lỗi tải, hiển thị khung trung tính ghi rõ — không thay bằng ảnh khác.
export function Img({ src, alt, className, eager }: { src: string | null; alt: string; className?: string; eager?: boolean }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <div className={`flex h-full w-full items-center justify-center text-center text-[0.7rem] uppercase tracking-widest text-mute ${className ?? ""}`}>
        Chưa có ảnh
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setBroken(true)} className={className} referrerPolicy="no-referrer" />;
}
