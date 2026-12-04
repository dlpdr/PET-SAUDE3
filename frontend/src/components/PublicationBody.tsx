"use client";

import Image from "next/image";
import type { CarouselImageItem } from "@/components/ImageCarousel";

interface PublicationBodyProps {
  text: string;
  images: CarouselImageItem[];
  showMissingPlaceholders?: boolean;
}

const IMAGE_MARKER_REGEX = /\[\[imagem:(\d+)\]\]/gi;

export default function PublicationBody({
  text,
  images,
  showMissingPlaceholders = false,
}: PublicationBodyProps) {
  const parts: Array<{ type: "text"; content: string } | { type: "image"; index: number }> = [];
  let lastIndex = 0;

  for (const match of text.matchAll(IMAGE_MARKER_REGEX)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      parts.push({ type: "text", content: text.slice(lastIndex, matchIndex) });
    }
    const imgNum = Number.parseInt(match[1], 10);
    if (!Number.isNaN(imgNum) && imgNum >= 1) {
      parts.push({ type: "image", index: imgNum - 1 });
    }
    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push({ type: "text", content: text.slice(lastIndex) });
  }

  if (parts.length === 0) {
    return <p className="text-slate-400 italic">Nenhum texto informado ainda.</p>;
  }

  return (
    <div className="space-y-6">
      {parts.map((part, idx) => {
        if (part.type === "text") {
          const trimmed = part.content.replace(/^\n+|\n+$/g, "");
          if (!trimmed) return null;
          return (
            <div
              key={`text-${idx}`}
              className="text-slate-800 text-lg md:text-xl leading-loose font-serif whitespace-pre-wrap"
            >
              {trimmed}
            </div>
          );
        }

        const img = images[part.index];
        if (!img) {
          if (!showMissingPlaceholders) return null;
          return (
            <div
              key={`missing-${idx}`}
              className="my-6 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/70 p-4 text-center text-sm text-amber-800 font-sans"
            >
              Marcador <code>[[imagem:{part.index + 1}]]</code> — anexe a imagem #{part.index + 1} abaixo para exibi-la aqui.
            </div>
          );
        }

        return (
          <figure
            key={`img-${idx}-${img.src}`}
            className="my-8 overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm"
          >
            <div className="relative w-full bg-slate-50 flex justify-center">
              <Image
                unoptimized
                width={1200}
                height={720}
                src={img.src}
                alt={img.alt}
                className="w-full max-h-[520px] object-cover"
              />
            </div>
            {img.caption && (
              <figcaption className="px-5 py-3.5 text-sm text-slate-600 bg-slate-50/80 border-t border-slate-100 font-sans">
                {img.caption}
              </figcaption>
            )}
          </figure>
        );
      })}
    </div>
  );
}
