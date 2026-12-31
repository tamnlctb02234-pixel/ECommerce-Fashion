"use client";
import { useState } from "react";
import { Img } from "../ui/Img";

export function Gallery({ images, name }: { images: { url: string; alt: string | null }[]; name: string }) {
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const cur = images[i];
  return (
    <div className="grid gap-4 md:grid-cols-[72px_1fr]">
      {images.length > 1 && (
        <div className="order-2 flex gap-3 md:order-1 md:flex-col" role="tablist" aria-label="Ảnh sản phẩm">
          {images.map((im, n) => (
            <button key={im.url} role="tab" aria-selected={n === i} aria-label={`Ảnh ${n + 1}`} onClick={() => setI(n)} className={`card-img !aspect-square w-[72px] border ${n === i ? "border-ink" : "border-transparent"}`}><Img src={im.url} alt="" /></button>
          ))}
        </div>
      )}
      <div
        className="card-img order-1 !aspect-[4/5] cursor-zoom-in md:order-2"
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }); }}
        onMouseLeave={() => setZoom(null)}
      >
        <div className="h-full w-full transition-transform duration-200 ease-out" style={zoom ? { transform: "scale(2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}>
          <Img src={cur?.url ?? null} alt={cur?.alt ?? name} eager />
        </div>
      </div>
    </div>
  );
}
