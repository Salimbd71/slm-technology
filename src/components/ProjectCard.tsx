import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  CalendarDays,
  Check,
  Download,
  Globe,
  Monitor,
  Pill,
  Share2,
  Smartphone,
  Sparkles,
  Tv
} from 'lucide-react';
import { Lang, PortfolioItem } from '../types';
import { getAccent, isSafeUrl } from '../utils/safe';
import { DeviceShowcase } from './DeviceShowcase';
import { LightboxSlide } from './LightboxModal';

interface ProjectCardProps {
  item: PortfolioItem;
  index: number;
  lang: Lang;
  highlighted?: boolean;
  onOpenLightbox: (title: string, slides: LightboxSlide[], startIndex: number) => void;
  onRequestSimilar: (projectType: 'app' | 'website', projectName: string) => void;
  onShare: (item: PortfolioItem, latestTag?: string) => void;
}

function renderFallbackIcon(iconClass?: string, isWebsite?: boolean) {
  const cls = (iconClass || '').toLowerCase();
  if (isWebsite || cls.includes('globe') || cls.includes('laptop')) return <Globe className="w-6 h-6" />;
  if (cls.includes('pill') || cls.includes('med')) return <Pill className="w-6 h-6" />;
  if (cls.includes('tv') || cls.includes('video')) return <Tv className="w-6 h-6" />;
  if (cls.includes('calendar')) return <CalendarDays className="w-6 h-6" />;
  if (cls.includes('briefcase') || cls.includes('job')) return <Briefcase className="w-6 h-6" />;
  if (cls.includes('mosque') || cls.includes('moon')) return <Sparkles className="w-6 h-6" />;
  return <Smartphone className="w-6 h-6" />;
}

export const ProjectCard: React.FC<ProjectCardProps> = ({
  item,
  index,
  lang,
  highlighted = false,
  onOpenLightbox,
  onRequestSimilar,
  onShare
}) => {
  const isWebsite = item.type === 'website';
  const reversed = index % 2 === 1;
  const accent = getAccent(item.accent);
  const [iconFailed, setIconFailed] = useState(false);
  const [latestTag, setLatestTag] = useState<string>('');
  const [showAllFeatures, setShowAllFeatures] = useState(false);

  const features = lang === 'en' ? item.features.en : item.features.bn;
  const visibleFeatures = showAllFeatures ? features : features.slice(0, 6);
  const hasMoreFeatures = features.length > 6;

  useEffect(() => {
    if (isWebsite || !item.releaseOwner || !item.releaseRepo) return;
    let active = true;
    const url = `https://api.github.com/repos/${encodeURIComponent(item.releaseOwner)}/${encodeURIComponent(item.releaseRepo)}/releases/latest`;
    fetch(url, { headers: { Accept: 'application/vnd.github.v3+json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.tag_name) setLatestTag(String(data.tag_name));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isWebsite, item.releaseOwner, item.releaseRepo]);

  const primaryHref = isWebsite ? item.liveUrl : item.apkUrl;
  const safePrimaryHref: string =
    primaryHref && isSafeUrl(primaryHref) ? primaryHref : '#contact';

  return (
    <article
      id={`app-${item.id}`}
      className={`scroll-mt-24 rounded-3xl border bg-white dark:bg-[#111827]/90 p-5 sm:p-7 lg:p-9 transition-all duration-500 ${
        highlighted
          ? `${accent.border} ring-4 ${accent.ring} shadow-2xl shadow-indigo-500/15`
          : 'border-slate-200 dark:border-slate-800/90'
      }`}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        {/* Content Column */}
        <div
          className={`lg:col-span-5 flex flex-col justify-between gap-6 ${
            reversed ? 'lg:order-2' : 'lg:order-1'
          }`}
        >
          <div className="space-y-5">
            {/* Unboxed Metadata Line (Zero Pill Discipline) */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className={accent.text}>
                {isWebsite
                  ? lang === 'en' ? 'Responsive Website' : 'রেসপন্সিভ ওয়েবসাইট'
                  : lang === 'en' ? 'Android Application' : 'অ্যান্ড্রয়েড অ্যাপ্লিকেশন'}
              </span>
              {item.category && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{item.category}</span>
                </>
              )}
              {!isWebsite && latestTag && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{latestTag}</span>
                </>
              )}
              {isWebsite && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Monitor className="w-3 h-3" />
                    <Smartphone className="w-3 h-3" />
                    {lang === 'en' ? 'Desktop & Mobile' : 'ডেক্সটপ ও মোবাইল'}
                  </span>
                </>
              )}
            </div>

            {/* Header with Icon & Title */}
            <div className="flex items-start gap-4">
              {item.iconType === 'image' && item.iconImage && isSafeUrl(item.iconImage) && !iconFailed ? (
                <img
                  src={item.iconImage}
                  alt={`${item.name} icon`}
                  referrerPolicy="no-referrer"
                  onError={() => setIconFailed(true)}
                  className="w-14 h-14 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 bg-white shrink-0"
                />
              ) : (
                <div
                  className={`w-14 h-14 rounded-2xl border ${accent.border} ${accent.softBg} flex items-center justify-center shrink-0`}
                >
                  {renderFallbackIcon(item.iconClass, isWebsite)}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2.5">
                  <h3 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 dark:text-white leading-tight min-w-0">
                    {item.name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => onShare(item, latestTag || undefined)}
                    title={lang === 'en' ? `Share ${item.name}` : `${item.name} শেয়ার করুন`}
                    aria-label={lang === 'en' ? `Share ${item.name}` : `${item.name} শেয়ার করুন`}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold shrink-0 transition cursor-pointer ${accent.border} ${accent.softBg} hover:opacity-90`}
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{lang === 'en' ? 'Share' : 'শেয়ার'}</span>
                  </button>
                </div>
                {item.subtitle && (
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {item.subtitle}
                  </p>
                )}
              </div>
            </div>

            {/* Description */}
            <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
              {lang === 'en' ? item.description.en : item.description.bn}
            </p>

            {/* Tech Stack Line (for Websites) */}
            {isWebsite && item.techStack && item.techStack.length > 0 && (
              <div className="text-xs font-mono text-slate-500 dark:text-slate-400 border-t border-slate-200/80 dark:border-slate-800 pt-3">
                {item.techStack.join(' · ')}
              </div>
            )}

            {/* Features List */}
            <div className="space-y-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-200">
                {lang === 'en' ? 'Key Highlights' : 'প্রধান বৈশিষ্ট্যসমূহ'}
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-x-4 gap-y-2">
                {visibleFeatures.map((feat, i) => (
                  <li
                    key={`${item.id}-f-${i}`}
                    className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-snug"
                  >
                    <Check className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${accent.text}`} />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
              {hasMoreFeatures && (
                <button
                  type="button"
                  onClick={() => setShowAllFeatures((v) => !v)}
                  className={`text-xs font-semibold ${accent.text} hover:underline cursor-pointer`}
                >
                  {showAllFeatures
                    ? lang === 'en' ? 'Show fewer features' : 'কম দেখুন'
                    : lang === 'en'
                      ? `View all ${features.length} features`
                      : `সবগুলো (${features.length}টি) ফিচার দেখুন`}
                </button>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={safePrimaryHref}
              target={safePrimaryHref.startsWith('http') ? '_blank' : undefined}
              rel={safePrimaryHref.startsWith('http') ? 'noopener noreferrer' : undefined}
              className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition whitespace-nowrap shrink-0 ${accent.primaryBtn}`}
            >
              {isWebsite ? (
                <>
                  <span>{lang === 'en' ? 'Visit Live Website' : 'লাইভ ওয়েবসাইট দেখুন'}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>{lang === 'en' ? 'Download APK' : 'APK ডাউনলোড করুন'}</span>
                </>
              )}
            </a>

            <button
              type="button"
              onClick={() => onRequestSimilar(isWebsite ? 'website' : 'app', item.name)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{lang === 'en' ? 'Build Similar' : 'এরকম তৈরি করুন'}</span>
            </button>
          </div>
        </div>

        {/* Device Frame Stage Column */}
        <div className={`lg:col-span-7 flex flex-col justify-center ${reversed ? 'lg:order-1' : 'lg:order-2'}`}>
          <DeviceShowcase
            item={item}
            lang={lang}
            reversed={reversed}
            onOpenLightbox={(slides, idx) => onOpenLightbox(item.name, slides, idx)}
          />
        </div>
      </div>
    </article>
  );
};
