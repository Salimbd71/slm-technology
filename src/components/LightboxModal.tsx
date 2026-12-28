import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X, Monitor, Smartphone } from 'lucide-react';
import { Lang } from '../types';

export interface LightboxSlide {
  src: string;
  kind: 'mobile' | 'desktop';
  caption?: string;
}

interface LightboxModalProps {
  title: string;
  slides: LightboxSlide[];
  activeIndex: number;
  lang: Lang;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  title,
  slides,
  activeIndex,
  lang,
  onClose,
  onChangeIndex
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onChangeIndex((activeIndex + 1) % slides.length);
      if (e.key === 'ArrowLeft') onChangeIndex((activeIndex - 1 + slides.length) % slides.length);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeIndex, slides.length, onClose, onChangeIndex]);

  const dragStartX = React.useRef<number | null>(null);
  const dragStartY = React.useRef<number | null>(null);

  const goPrev = () => onChangeIndex((activeIndex - 1 + slides.length) % slides.length);
  const goNext = () => onChangeIndex((activeIndex + 1) % slides.length);

  const handleSwipeEnd = (clientX: number, clientY: number) => {
    if (dragStartX.current === null || dragStartY.current === null || slides.length <= 1) return;
    const dx = clientX - dragStartX.current;
    const dy = clientY - dragStartY.current;
    dragStartX.current = null;
    dragStartY.current = null;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.1) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const current = slides[activeIndex];
  if (!current) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/92 backdrop-blur-md flex flex-col animate-panel-in"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} screenshot gallery`}
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-semibold text-white truncate">{title}</h3>
          <p className="text-xs text-slate-400 flex items-center gap-2 mt-0.5 tabular-nums">
            <span className="inline-flex items-center gap-1">
              {current.kind === 'desktop' ? <Monitor className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
              {current.kind === 'desktop'
                ? lang === 'en' ? 'Desktop View' : 'ডেক্সটপ ভিউ'
                : lang === 'en' ? 'Mobile View' : 'মোবাইল ভিউ'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {String(activeIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close gallery"
          className="w-10 h-10 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-white flex items-center justify-center transition cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Stage (Swipe left/right enabled) */}
      <div
        className="relative flex-1 min-h-0 flex items-center justify-center px-4 sm:px-14 py-6 select-none touch-pan-y"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          const t = e.changedTouches[0];
          if (t) {
            dragStartX.current = t.clientX;
            dragStartY.current = t.clientY;
          }
        }}
        onTouchEnd={(e) => {
          const t = e.changedTouches[0];
          if (t) handleSwipeEnd(t.clientX, t.clientY);
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse') {
            dragStartX.current = e.clientX;
            dragStartY.current = e.clientY;
          }
        }}
        onPointerUp={(e) => {
          if (e.pointerType === 'mouse') {
            handleSwipeEnd(e.clientX, e.clientY);
          }
        }}
      >
        {slides.length > 1 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous screenshot"
            className="absolute left-3 sm:left-5 z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <div className="max-h-full max-w-full flex items-center justify-center pointer-events-none">
          {current.kind === 'desktop' ? (
            <div className="w-[min(92vw,1080px)] rounded-xl overflow-hidden border border-white/15 bg-slate-900 shadow-2xl">
              <div className="h-8 bg-slate-800/90 border-b border-white/10 px-3 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
              </div>
              <img
                key={current.src}
                src={current.src}
                alt={current.caption || `${title} desktop screenshot ${activeIndex + 1}`}
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-full max-h-[68vh] object-contain bg-slate-950 animate-panel-in"
              />
            </div>
          ) : (
            <div className="rounded-[28px] p-2.5 bg-slate-900 border border-white/20 shadow-2xl">
              <img
                key={current.src}
                src={current.src}
                alt={current.caption || `${title} mobile screenshot ${activeIndex + 1}`}
                referrerPolicy="no-referrer"
                draggable={false}
                className="max-h-[70vh] w-auto rounded-[20px] object-contain bg-slate-950 animate-panel-in"
              />
            </div>
          )}
        </div>

        {slides.length > 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Next screenshot"
            className="absolute right-3 sm:right-5 z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center transition cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Thumbnail Strip */}
      {slides.length > 1 && (
        <div
          className="px-4 py-3 border-t border-white/10 bg-slate-950/80 overflow-x-auto no-scrollbar"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-center gap-2 min-w-max mx-auto">
            {slides.map((s, idx) => (
              <button
                key={`${s.src}-${idx}`}
                type="button"
                onClick={() => onChangeIndex(idx)}
                className={`relative rounded-lg overflow-hidden border transition cursor-pointer shrink-0 ${
                  idx === activeIndex
                    ? 'border-indigo-400 scale-105 opacity-100'
                    : 'border-white/15 opacity-50 hover:opacity-90'
                }`}
              >
                <img
                  src={s.src}
                  alt={`Thumbnail ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className={s.kind === 'desktop' ? 'w-16 h-10 object-cover' : 'w-9 h-12 object-cover'}
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
