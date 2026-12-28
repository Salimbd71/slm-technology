import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Monitor,
  Smartphone,
  Columns2,
  Globe
} from 'lucide-react';
import { Lang, PortfolioItem } from '../types';
import { formatDomain, getAccent } from '../utils/safe';
import { LightboxSlide } from './LightboxModal';

interface DeviceShowcaseProps {
  item: PortfolioItem;
  lang: Lang;
  reversed?: boolean;
  onOpenLightbox: (slides: LightboxSlide[], startIndex: number) => void;
}

export const DeviceShowcase: React.FC<DeviceShowcaseProps> = ({
  item,
  lang,
  reversed = false,
  onOpenLightbox
}) => {
  const isWebsite = item.type === 'website';
  const accent = getAccent(item.accent);

  const desktopShots =
    item.desktopScreenshots && item.desktopScreenshots.length > 0
      ? item.desktopScreenshots
      : isWebsite
        ? item.screenshots || []
        : [];
  const mobileShots =
    item.mobileScreenshots && item.mobileScreenshots.length > 0
      ? item.mobileScreenshots
      : item.screenshots || [];

  const [viewMode, setViewMode] = useState<'dual' | 'desktop' | 'mobile'>('dual');
  const [desktopIdx, setDesktopIdx] = useState(0);
  const [mobileIdx, setMobileIdx] = useState(0);
  const [imgFailedMap, setImgFailedMap] = useState<Record<string, boolean>>({});

  // Swipe / drag gesture state
  const dragStartX = React.useRef<number | null>(null);
  const dragStartY = React.useRef<number | null>(null);
  const didSwipe = React.useRef(false);

  const SWIPE_THRESHOLD = 40;

  const startDrag = (clientX: number, clientY: number) => {
    dragStartX.current = clientX;
    dragStartY.current = clientY;
    didSwipe.current = false;
  };

  const endDrag = (clientX: number, clientY: number, onPrev: () => void, onNext: () => void) => {
    if (dragStartX.current === null || dragStartY.current === null) return;
    const dx = clientX - dragStartX.current;
    const dy = clientY - dragStartY.current;
    dragStartX.current = null;
    dragStartY.current = null;

    if (Math.abs(dx) >= SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy) * 1.1) {
      didSwipe.current = true;
      if (dx < 0) onNext();
      else onPrev();
    }
  };

  const cancelDrag = () => {
    dragStartX.current = null;
    dragStartY.current = null;
  };

  const markFailed = (src: string) => {
    setImgFailedMap((prev) => ({ ...prev, [src]: true }));
  };

  const buildAllSlides = (): { slides: LightboxSlide[]; initialIndex: number } => {
    if (isWebsite) {
      const dSlides: LightboxSlide[] = desktopShots.map((src, i) => ({
        src,
        kind: 'desktop',
        caption: `${item.name} — Desktop ${i + 1}`
      }));
      const mSlides: LightboxSlide[] = mobileShots.map((src, i) => ({
        src,
        kind: 'mobile',
        caption: `${item.name} — Mobile ${i + 1}`
      }));
      const combined = [...dSlides, ...mSlides];
      if (!combined.length) return { slides: [], initialIndex: 0 };
      const initialIndex =
        viewMode === 'mobile' ? Math.min(dSlides.length + mobileIdx, combined.length - 1) : desktopIdx;
      return { slides: combined, initialIndex };
    }
    const slides: LightboxSlide[] = mobileShots.map((src, i) => ({
      src,
      kind: 'mobile',
      caption: `${item.name} — Screen ${i + 1}`
    }));
    return { slides, initialIndex: mobileIdx };
  };

  const openCurrentLightbox = (overrideIndex?: number) => {
    if (didSwipe.current) {
      didSwipe.current = false;
      return;
    }
    const { slides, initialIndex } = buildAllSlides();
    if (!slides.length) return;
    onOpenLightbox(slides, overrideIndex !== undefined ? overrideIndex : initialIndex);
  };

  // Fallback stage if no screenshots exist
  if ((isWebsite && !desktopShots.length && !mobileShots.length) || (!isWebsite && !mobileShots.length)) {
    return (
      <div className="h-full min-h-[300px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/70 flex flex-col items-center justify-center p-8 text-center">
        {isWebsite ? (
          <Monitor className="w-10 h-10 text-slate-400 mb-3" />
        ) : (
          <Smartphone className="w-10 h-10 text-slate-400 mb-3" />
        )}
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">{item.name}</p>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'en' ? 'Screenshots will appear here soon.' : 'স্ক্রিনশট শীঘ্রই যুক্ত করা হবে।'}
        </p>
      </div>
    );
  }

  // WEBSITE SHOWCASE (Desktop / Mobile / Dual Interactive View)
  if (isWebsite) {
    const activeDesktop = desktopShots[desktopIdx] || mobileShots[0];
    const activeMobile = mobileShots[mobileIdx] || desktopShots[0];
    const activeThumbList = viewMode === 'mobile' ? mobileShots : desktopShots;
    const activeThumbIdx = viewMode === 'mobile' ? mobileIdx : desktopIdx;

    const stepWebsitePrev = () => {
      if (viewMode === 'mobile' || (desktopShots.length <= 1 && mobileShots.length > 1)) {
        if (mobileShots.length > 1) {
          setMobileIdx((prev) => (prev - 1 + mobileShots.length) % mobileShots.length);
        }
      } else if (desktopShots.length > 1) {
        setDesktopIdx((prev) => (prev - 1 + desktopShots.length) % desktopShots.length);
      }
    };

    const stepWebsiteNext = () => {
      if (viewMode === 'mobile' || (desktopShots.length <= 1 && mobileShots.length > 1)) {
        if (mobileShots.length > 1) {
          setMobileIdx((prev) => (prev + 1) % mobileShots.length);
        }
      } else if (desktopShots.length > 1) {
        setDesktopIdx((prev) => (prev + 1) % desktopShots.length);
      }
    };

    return (
      <div className="flex flex-col justify-between h-full gap-4">
        {/* Device Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/70"
            role="tablist"
            aria-label="Preview mode"
          >
            {(
              [
                { id: 'dual', icon: Columns2, label: lang === 'en' ? 'Dual' : 'ডুয়াল' },
                { id: 'desktop', icon: Monitor, label: lang === 'en' ? 'Desktop' : 'ডেক্সটপ' },
                { id: 'mobile', icon: Smartphone, label: lang === 'en' ? 'Mobile' : 'মোবাইল' }
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setViewMode(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => openCurrentLightbox()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Expand className="w-3.5 h-3.5" />
            <span>{lang === 'en' ? 'Full Screen' : 'বড় করে দেখুন'}</span>
          </button>
        </div>

        {/* Interactive Stage */}
        <div
          onTouchStart={(e) => {
            if (e.touches.length === 1) startDrag(e.touches[0].clientX, e.touches[0].clientY);
          }}
          onTouchEnd={(e) => {
            if (e.changedTouches.length === 1) {
              endDrag(e.changedTouches[0].clientX, e.changedTouches[0].clientY, stepWebsitePrev, stepWebsiteNext);
            }
          }}
          onTouchCancel={cancelDrag}
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse' && e.button === 0) startDrag(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (e.pointerType === 'mouse') endDrag(e.clientX, e.clientY, stepWebsitePrev, stepWebsiteNext);
          }}
          onPointerCancel={cancelDrag}
          className="device-stage relative flex-1 min-h-[290px] sm:min-h-[340px] rounded-2xl bg-subtle-grid border border-slate-200/90 dark:border-slate-800/90 bg-slate-100/70 dark:bg-slate-950/60 p-4 sm:p-6 flex items-center justify-center overflow-hidden select-none touch-pan-y"
        >
          {viewMode === 'desktop' && (
            <div
              key={`desk-${activeDesktop}`}
              onClick={() => openCurrentLightbox(desktopIdx)}
              className="w-full max-w-[560px] rounded-xl overflow-hidden border border-slate-300/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 shadow-xl cursor-zoom-in animate-panel-in"
            >
              <div className="h-8 px-3 bg-slate-100 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700/80 flex items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400/90" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/90" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/90" />
                </div>
                <div className="ml-2 flex-1 min-w-0 h-5 px-2.5 rounded bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  <Globe className="w-3 h-3 shrink-0" />
                  <span className="truncate">{formatDomain(item.liveUrl)}</span>
                </div>
              </div>
              <div className="aspect-[16/10] bg-slate-950 overflow-hidden">
                {imgFailedMap[activeDesktop] ? (
                  <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">{item.name}</div>
                ) : (
                  <img
                    src={activeDesktop}
                    alt={`${item.name} desktop preview`}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={() => markFailed(activeDesktop)}
                    className="w-full h-full object-cover object-top"
                  />
                )}
              </div>
            </div>
          )}

          {viewMode === 'mobile' && (
            <div
              key={`mob-${activeMobile}`}
              onClick={() => openCurrentLightbox(desktopShots.length + mobileIdx)}
              className="w-[210px] sm:w-[235px] rounded-[28px] p-2 bg-slate-900 dark:bg-slate-800 border border-slate-700/80 shadow-2xl cursor-zoom-in animate-panel-in"
            >
              <div className="mx-auto mb-1.5 w-14 h-1 rounded-full bg-slate-700" />
              <div className="aspect-[9/19] rounded-[20px] overflow-hidden bg-slate-950">
                {imgFailedMap[activeMobile] ? (
                  <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">{item.name}</div>
                ) : (
                  <img
                    src={activeMobile}
                    alt={`${item.name} mobile preview`}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={() => markFailed(activeMobile)}
                    className="w-full h-full object-cover object-top"
                  />
                )}
              </div>
            </div>
          )}

          {viewMode === 'dual' && (
            <div className="relative w-full max-w-[600px] pb-4 pt-1 flex items-center animate-panel-in">
              {/* Desktop Browser */}
              <div
                onClick={() => openCurrentLightbox(desktopIdx)}
                className={`w-[88%] rounded-xl overflow-hidden border border-slate-300/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 shadow-2xl cursor-zoom-in ${
                  reversed ? 'device-tilt-left ml-auto' : 'device-tilt-right'
                }`}
              >
                <div className="h-7 px-3 bg-slate-100 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700/80 flex items-center gap-2">
                  <div className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-rose-400/90" />
                    <span className="w-2 h-2 rounded-full bg-amber-400/90" />
                    <span className="w-2 h-2 rounded-full bg-emerald-400/90" />
                  </div>
                  <div className="ml-1.5 flex-1 min-w-0 h-4 px-2 rounded bg-white/90 dark:bg-slate-900/90 text-[10px] font-mono text-slate-500 truncate flex items-center">
                    {formatDomain(item.liveUrl)}
                  </div>
                </div>
                <div className="aspect-[16/10] bg-slate-950 overflow-hidden">
                  {imgFailedMap[activeDesktop] ? (
                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">{item.name}</div>
                  ) : (
                    <img
                      src={activeDesktop}
                      alt={`${item.name} desktop preview`}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      onError={() => markFailed(activeDesktop)}
                      className="w-full h-full object-cover object-top"
                    />
                  )}
                </div>
              </div>

              {/* Overlapping Mobile Frame */}
              <div
                onClick={() => openCurrentLightbox(desktopShots.length + mobileIdx)}
                className={`absolute bottom-0 w-[29%] min-w-[105px] max-w-[155px] rounded-[20px] p-1.5 bg-slate-900 dark:bg-slate-800 border border-slate-600/80 shadow-2xl cursor-zoom-in transition-transform duration-300 hover:-translate-y-1.5 ${
                  reversed ? 'left-0' : 'right-0'
                }`}
              >
                <div className="mx-auto mb-1 w-8 h-1 rounded-full bg-slate-700" />
                <div className="aspect-[9/19] rounded-[14px] overflow-hidden bg-slate-950">
                  {imgFailedMap[activeMobile] ? (
                    <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400 p-2 text-center">
                      {item.name}
                    </div>
                  ) : (
                    <img
                      src={activeMobile}
                      alt={`${item.name} mobile preview`}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      onError={() => markFailed(activeMobile)}
                      className="w-full h-full object-cover object-top"
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Filmstrip Thumbnails */}
        {activeThumbList.length > 1 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (viewMode === 'mobile') {
                  setMobileIdx((prev) => (prev - 1 + mobileShots.length) % mobileShots.length);
                } else {
                  setDesktopIdx((prev) => (prev - 1 + desktopShots.length) % desktopShots.length);
                }
              }}
              aria-label="Previous screenshot"
              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex-1 flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
              {activeThumbList.map((src, idx) => (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={() => (viewMode === 'mobile' ? setMobileIdx(idx) : setDesktopIdx(idx))}
                  className={`rounded-lg overflow-hidden border transition shrink-0 cursor-pointer ${
                    idx === activeThumbIdx
                      ? `${accent.border} ring-2 ${accent.ring} opacity-100`
                      : 'border-slate-200 dark:border-slate-800 opacity-60 hover:opacity-100'
                  }`}
                >
                  <img
                    src={src}
                    alt={`Preview ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className={viewMode === 'mobile' ? 'w-8 h-12 object-cover object-top' : 'w-16 h-10 object-cover object-top'}
                  />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                if (viewMode === 'mobile') {
                  setMobileIdx((prev) => (prev + 1) % mobileShots.length);
                } else {
                  setDesktopIdx((prev) => (prev + 1) % desktopShots.length);
                }
              }}
              aria-label="Next screenshot"
              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // ANDROID APP SHOWCASE (3D Phone Fan Stage + Filmstrip)
  const total = mobileShots.length;
  const activeSrc = mobileShots[mobileIdx];
  const prevIdx = (mobileIdx - 1 + total) % total;
  const nextIdx = (mobileIdx + 1) % total;
  const prevSrc = total > 1 ? mobileShots[prevIdx] : null;
  const nextSrc = total > 2 ? mobileShots[nextIdx] : null;

  return (
    <div className="flex flex-col justify-between h-full gap-4">
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
          <Smartphone className="w-3.5 h-3.5" />
          <span>
            {lang === 'en' ? 'Screen' : 'স্ক্রিন'} {String(mobileIdx + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
        </span>
        <button
          type="button"
          onClick={() => openCurrentLightbox(mobileIdx)}
          className="inline-flex items-center gap-1.5 font-medium hover:text-indigo-600 dark:hover:text-indigo-400 transition whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Expand className="w-3.5 h-3.5" />
          <span>{lang === 'en' ? 'Full Gallery' : 'বড় করে দেখুন'}</span>
        </button>
      </div>

      {/* Layered Phone Fan Stage */}
      <div
        onTouchStart={(e) => {
          if (e.touches.length === 1) startDrag(e.touches[0].clientX, e.touches[0].clientY);
        }}
        onTouchEnd={(e) => {
          if (e.changedTouches.length === 1 && total > 1) {
            endDrag(
              e.changedTouches[0].clientX,
              e.changedTouches[0].clientY,
              () => setMobileIdx(prevIdx),
              () => setMobileIdx(nextIdx)
            );
          }
        }}
        onTouchCancel={cancelDrag}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button === 0) startDrag(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (e.pointerType === 'mouse' && total > 1) {
            endDrag(
              e.clientX,
              e.clientY,
              () => setMobileIdx(prevIdx),
              () => setMobileIdx(nextIdx)
            );
          }
        }}
        onPointerCancel={cancelDrag}
        className="device-stage relative min-h-[340px] sm:min-h-[385px] rounded-2xl bg-subtle-grid border border-slate-200/90 dark:border-slate-800/90 bg-slate-100/70 dark:bg-slate-950/60 px-4 py-6 flex items-center justify-center overflow-hidden select-none touch-pan-y"
      >
        {/* Left Previous Angled Screen */}
        {prevSrc && (
          <button
            type="button"
            onClick={() => {
              if (didSwipe.current) {
                didSwipe.current = false;
                return;
              }
              setMobileIdx(prevIdx);
            }}
            aria-label="View previous screen"
            className="hidden sm:block absolute left-4 lg:left-7 w-[140px] md:w-[155px] rounded-[22px] p-1.5 bg-slate-900/90 border border-slate-700/60 shadow-lg opacity-55 hover:opacity-90 -translate-x-1 -rotate-6 transition-all duration-300 hover:rotate-0 hover:scale-105 cursor-pointer"
          >
            <div className="aspect-[9/19] rounded-[16px] overflow-hidden bg-slate-950">
              {!imgFailedMap[prevSrc] && (
                <img
                  src={prevSrc}
                  alt={`${item.name} previous screen`}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  onError={() => markFailed(prevSrc)}
                  className="w-full h-full object-cover object-top"
                />
              )}
            </div>
          </button>
        )}

        {/* Right Next Angled Screen */}
        {nextSrc && (
          <button
            type="button"
            onClick={() => {
              if (didSwipe.current) {
                didSwipe.current = false;
                return;
              }
              setMobileIdx(nextIdx);
            }}
            aria-label="View next screen"
            className="hidden sm:block absolute right-4 lg:right-7 w-[140px] md:w-[155px] rounded-[22px] p-1.5 bg-slate-900/90 border border-slate-700/60 shadow-lg opacity-55 hover:opacity-90 translate-x-1 rotate-6 transition-all duration-300 hover:rotate-0 hover:scale-105 cursor-pointer"
          >
            <div className="aspect-[9/19] rounded-[16px] overflow-hidden bg-slate-950">
              {!imgFailedMap[nextSrc] && (
                <img
                  src={nextSrc}
                  alt={`${item.name} next screen`}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  onError={() => markFailed(nextSrc)}
                  className="w-full h-full object-cover object-top"
                />
              )}
            </div>
          </button>
        )}

        {/* Center Active Smartphone Mockup */}
        <button
          type="button"
          onClick={() => openCurrentLightbox(mobileIdx)}
          aria-label={`Open ${item.name} screenshot ${mobileIdx + 1} in full view`}
          className={`relative z-10 w-[190px] sm:w-[205px] rounded-[30px] p-2 bg-slate-900 dark:bg-slate-800 border border-slate-700 shadow-2xl cursor-zoom-in ${
            reversed ? 'device-tilt-left' : 'device-tilt-right'
          }`}
        >
          <div className="mx-auto mb-1.5 w-14 h-1.5 rounded-full bg-slate-700/90" />
          <div className="aspect-[9/19] rounded-[22px] overflow-hidden bg-slate-950">
            {imgFailedMap[activeSrc] ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-xs text-slate-400">
                <Smartphone className="w-7 h-7 mb-2 opacity-60" />
                <span>{item.name}</span>
              </div>
            ) : (
              <img
                key={activeSrc}
                src={activeSrc}
                alt={`${item.name} screenshot ${mobileIdx + 1}`}
                referrerPolicy="no-referrer"
                draggable={false}
                onError={() => markFailed(activeSrc)}
                className="w-full h-full object-cover object-top animate-panel-in"
              />
            )}
          </div>
          <div className="mx-auto mt-1.5 w-16 h-1 rounded-full bg-slate-700/70" />
        </button>
      </div>

      {/* Filmstrip Switcher */}
      {total > 1 && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileIdx(prevIdx)}
            aria-label="Previous screenshot"
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {mobileShots.map((src, idx) => (
              <button
                key={`${src}-${idx}`}
                type="button"
                onClick={() => setMobileIdx(idx)}
                className={`rounded-md overflow-hidden border transition shrink-0 cursor-pointer ${
                  idx === mobileIdx
                    ? `${accent.border} ring-2 ${accent.ring} opacity-100`
                    : 'border-slate-200 dark:border-slate-800 opacity-55 hover:opacity-100'
                }`}
              >
                <img
                  src={src}
                  alt={`Screen ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-8 h-12 object-cover object-top"
                />
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setMobileIdx(nextIdx)}
            aria-label="Next screenshot"
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 transition cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
