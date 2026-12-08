"use client";

import Image from "next/image";
import DOMPurify from "dompurify";
import type { CarouselImageItem } from "@/components/ImageCarousel";
import { isRichHtml } from "@/lib/publications";

interface PublicationBodyProps {
  text: string;
  images: CarouselImageItem[];
  showMissingPlaceholders?: boolean;
}

const IMAGE_MARKER_SPLIT_REGEX = /(?:<p(?:\s[^>]*)?>\s*)?(\[\[imagem:\d+\]\])(?:\s*<\/p>)?/gi;
const IMAGE_MARKER_EXACT_REGEX = /^\[\[imagem:(\d+)\]\]$/i;

function sanitizeRichHtml(html: string): string {
  if (typeof window === "undefined") return "";
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "p",
      "br",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "s",
      "h2",
      "h3",
      "ul",
      "ol",
      "li",
      "blockquote",
      "a",
      "span",
      "mark",
    ],
    ALLOWED_ATTR: ["href", "target", "rel", "style"],
    ALLOW_DATA_ATTR: false,
  });
}

export default function PublicationBody({
  text,
  images,
  showMissingPlaceholders = false,
}: PublicationBodyProps) {
  if (!text || !text.trim()) {
    return <p className="text-slate-400 italic">Nenhum texto informado ainda.</p>;
  }

  const richMode = isRichHtml(text);
  const tokens = text.split(IMAGE_MARKER_SPLIT_REGEX);

  return (
    <div className="space-y-6">
      {tokens.map((token, idx) => {
        if (!token) return null;

        const markerMatch = token.trim().match(IMAGE_MARKER_EXACT_REGEX);
        if (markerMatch) {
          const imgIndex = Number.parseInt(markerMatch[1], 10) - 1;
          const img = images[imgIndex];
          if (!img) {
            if (!showMissingPlaceholders) return null;
            return (
              <div
                key={`missing-${idx}`}
                className="my-6 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/70 p-4 text-center text-sm text-amber-800 font-sans"
              >
                Marcador <code>[[imagem:{imgIndex + 1}]]</code> — anexe a foto #{imgIndex + 1} abaixo para exibi-la aqui.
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
        }

        if (richMode) {
          const cleanHtml = sanitizeRichHtml(token).trim();
          if (!cleanHtml || cleanHtml === "<p></p>") return null;
          return (
            <div
              key={`html-${idx}`}
              className="publication-rich-content font-serif"
              dangerouslySetInnerHTML={{ __html: cleanHtml }}
            />
          );
        }

        const trimmed = token.replace(/^\n+|\n+$/g, "");
        if (!trimmed) return null;
        return (
          <div
            key={`text-${idx}`}
            className="text-slate-800 text-lg md:text-xl leading-loose font-serif whitespace-pre-wrap"
          >
            {trimmed}
          </div>
        );
      })}
    </div>
  );
}
