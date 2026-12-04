"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Image as ImageIcon, Maximize2, X } from "lucide-react";

export interface CarouselImageItem {
  src: string;
  alt: string;
  caption?: string;
}

interface ImageCarouselProps {
  images: CarouselImageItem[];
  title?: string;
}

export default function ImageCarousel({ images, title = "Galeria de Fotos" }: ImageCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  if (!images || images.length === 0) return null;

  const safeIndex = currentIndex >= images.length ? 0 : currentIndex;
  const activeImage = images[safeIndex];
  const hasMultiple = images.length > 1;

  const goPrev = () => {
    setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const goNext = () => {
    setCurrentIndex((prev) => (prev + 1) % images.length);
  };

  return (
    <div className="mt-12 mb-8">
      <div className="flex items-center justify-between gap-4 mb-5">
        <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2.5">
          <span className="h-9 w-9 rounded-xl bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green-dark)] flex items-center justify-center">
            <ImageIcon size={20} />
          </span>
          {title}
        </h3>
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600">
          {safeIndex + 1} / {images.length}
        </span>
      </div>

      {/* Palco principal da roleta */}
      <div className="relative rounded-3xl overflow-hidden bg-slate-900 border border-slate-200/80 shadow-lg group">
        <div className="relative w-full h-64 sm:h-[400px] bg-slate-950 flex items-center justify-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeImage.src}-${safeIndex}`}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
              className="absolute inset-0 cursor-zoom-in"
              onClick={() => setLightboxOpen(true)}
            >
              <Image
                unoptimized
                src={activeImage.src}
                alt={activeImage.alt}
                fill
                className="object-contain"
              />
            </motion.div>
          </AnimatePresence>

          {/* Botão Ampliar */}
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="Ampliar imagem"
            className="absolute top-3 right-3 z-10 h-10 w-10 rounded-full bg-slate-900/70 hover:bg-slate-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md"
          >
            <Maximize2 size={18} />
          </button>

          {/* Setas Anterior / Próxima */}
          {hasMultiple && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Foto anterior"
                className="absolute left-3 top-1/2 -translate-y-1/2 z-10 h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-white/90 hover:bg-white text-slate-900 shadow-lg flex items-center justify-center transition-all active:scale-95"
              >
                <ChevronLeft size={22} />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Próxima foto"
                className="absolute right-3 top-1/2 -translate-y-1/2 z-10 h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-white/90 hover:bg-white text-slate-900 shadow-lg flex items-center justify-center transition-all active:scale-95"
              >
                <ChevronRight size={22} />
              </button>
            </>
          )}
        </div>

        {/* Legenda */}
        {activeImage.caption && (
          <div className="px-5 py-3.5 bg-white border-t border-slate-100 flex items-center justify-between gap-4">
            <p className="text-sm text-slate-600 font-medium">{activeImage.caption}</p>
          </div>
        )}
      </div>

      {/* Tira de miniaturas (roleta clicável) */}
      {hasMultiple && (
        <div className="mt-4 flex items-center gap-3 overflow-x-auto pb-2 pt-1 px-1">
          {images.map((img, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={`${img.src}-${idx}`}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                aria-label={`Ver imagem ${idx + 1}`}
                aria-current={isActive ? "true" : undefined}
                className={`relative h-16 w-24 sm:h-20 sm:w-28 rounded-xl overflow-hidden shrink-0 transition-all ${
                  isActive
                    ? "ring-3 ring-[var(--color-brand-green)] scale-[1.03] shadow-md opacity-100"
                    : "opacity-60 hover:opacity-95 border border-slate-200"
                }`}
              >
                <Image unoptimized src={img.src} alt={img.alt} fill className="object-cover" />
              </button>
            );
          })}
        </div>
      )}

      {/* Lightbox (tela cheia) */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Visualização ampliada da imagem"
          className="fixed inset-0 z-[70] bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Fechar visualização"
            className="absolute top-4 right-4 h-11 w-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
          >
            <X size={24} />
          </button>

          <div
            className="relative w-full max-w-5xl h-[70vh] flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              unoptimized
              src={activeImage.src}
              alt={activeImage.alt}
              fill
              className="object-contain"
            />
            {hasMultiple && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Foto anterior"
                  className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-white/90 hover:bg-white text-slate-900 shadow-lg flex items-center justify-center"
                >
                  <ChevronLeft size={24} />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Próxima foto"
                  className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-white/90 hover:bg-white text-slate-900 shadow-lg flex items-center justify-center"
                >
                  <ChevronRight size={24} />
                </button>
              </>
            )}
          </div>

          <div className="mt-4 text-center text-white/90 max-w-2xl" onClick={(e) => e.stopPropagation()}>
            {activeImage.caption && <p className="text-sm sm:text-base font-medium">{activeImage.caption}</p>}
            <p className="text-xs text-white/60 mt-1">
              Imagem {safeIndex + 1} de {images.length}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
