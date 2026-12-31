import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Globe,
  Languages,
  Layers,
  Lock,
  Mail,
  Menu,
  MessageCircle,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  X
} from 'lucide-react';
import { Lang, PortfolioItem, Theme } from './types';
import { Reveal } from './components/Reveal';
import { ProjectCard } from './components/ProjectCard';
import { DeveloperSection, InquiryType } from './components/DeveloperSection';
import { LightboxModal, LightboxSlide } from './components/LightboxModal';
import { ShareModal } from './components/ShareModal';

type FilterTab = 'all' | 'app' | 'website';

export const App: React.FC = () => {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem('slm_lang');
      return saved === 'en' ? 'en' : 'bn';
    } catch {
      return 'bn';
    }
  });

  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return localStorage.getItem('slm_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<FilterTab>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Hero stage cycling
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);

  // Lightbox state
  const [lightbox, setLightbox] = useState<{
    title: string;
    slides: LightboxSlide[];
    index: number;
  } | null>(null);

  // Developer section state (collapsed by default per user preference)
  const [devExpanded, setDevExpanded] = useState(false);
  const [inquiryType, setInquiryType] = useState<InquiryType>('app');
  const [presetNote, setPresetNote] = useState('');

  // Share modal & deep-link highlight state
  const [shareTarget, setShareTarget] = useState<{ item: PortfolioItem; latestTag?: string } | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('slm_lang', lang);
    } catch {}
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('slm_theme', theme);
    } catch {}
  }, [theme]);

  useEffect(() => {
    let active = true;
    fetch(`./apps.json?t=${Date.now()}`)
      .then((res) => {
        if (!res.ok) throw new Error('Catalog unavailable');
        return res.json();
      })
      .then((data) => {
        if (active) {
          setItems(Array.isArray(data) ? data : []);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setLoadError(
            lang === 'en'
              ? 'Unable to load portfolio items right now.'
              : 'প্রজেক্ট তালিকা লোড করা যাচ্ছে না।'
          );
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Deep-link support: ?app=<id> or #app-<id> opens portfolio straight to that card and highlights it
  useEffect(() => {
    if (loading || !items.length) return;
    let targetId = '';
    try {
      const params = new URLSearchParams(window.location.search);
      targetId = (params.get('app') || '').trim();
      if (!targetId && window.location.hash.startsWith('#app-')) {
        targetId = window.location.hash.slice(5).trim();
      }
    } catch {
      return;
    }
    if (!targetId) return;
    const match = items.find((i) => i.id === targetId);
    if (!match) return;

    setFilter('all');
    setHighlightedId(match.id);

    const scrollTimer = window.setTimeout(() => {
      const el = document.getElementById(`app-${match.id}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 180);

    const clearTimer = window.setTimeout(() => {
      setHighlightedId((prev) => (prev === match.id ? null : prev));
    }, 5200);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [loading, items]);

  const appItems = useMemo(() => items.filter((i) => i.type !== 'website'), [items]);
  const websiteItems = useMemo(() => items.filter((i) => i.type === 'website'), [items]);
  const filteredItems = useMemo(() => {
    if (filter === 'app') return appItems;
    if (filter === 'website') return websiteItems;
    return items;
  }, [filter, items, appItems, websiteItems]);

  // Dynamic hero showcase slides drawn from real portfolio images
  const heroSlides = useMemo(() => {
    const mobilePool: string[] = [];
    const desktopPool: string[] = [];
    for (const item of items) {
      if (item.type === 'website' && item.desktopScreenshots?.length) {
        desktopPool.push(item.desktopScreenshots[0]);
      }
      if (item.screenshots?.length) {
        mobilePool.push(item.screenshots[0]);
      }
    }
    return {
      desktop: desktopPool[0] || 'Images/hero_bg.jpg',
      mobiles: mobilePool.length > 0 ? mobilePool.slice(0, 4) : ['Images/396032.jpg', 'Images/MediAlert1.jpg']
    };
  }, [items]);

  useEffect(() => {
    if (heroSlides.mobiles.length <= 1) return;
    const timer = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % heroSlides.mobiles.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [heroSlides.mobiles.length]);

  const jumpToInquiry = (type: InquiryType, note = '') => {
    setInquiryType(type);
    if (note) setPresetNote(note);
    setDevExpanded(true);
    setMobileMenuOpen(false);
    window.setTimeout(() => {
      const target = document.getElementById('contact') || document.getElementById('developer');
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const marqueeItems =
    lang === 'en'
      ? [
          'Android Applications',
          'Responsive Websites',
          'Mobile & Desktop UI',
          'Offline-First Architecture',
          'Bilingual EN / বাংলা Design',
          'Custom Admin Panels',
          'Direct APK & Web Launch'
        ]
      : [
          'অ্যান্ড্রয়েড অ্যাপ ডেভেলপমেন্ট',
          'রেসপন্সিভ ওয়েবসাইট ডিজাইন',
          'মোবাইল ও ডেক্সটপ ভিউ',
          'অফলাইন-ফার্স্ট আর্কিটেকচার',
          'বাংলা ও ইংরেজি UI/UX',
          'কাস্টম অ্যাডমিন প্যানেল',
          'দ্রুতগতির পারফরম্যান্স'
        ];

  const activeHeroMobile = heroSlides.mobiles[heroSlideIdx] || heroSlides.mobiles[0];
  const secondaryHeroMobile = heroSlides.mobiles[(heroSlideIdx + 1) % heroSlides.mobiles.length];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#090D16] dark:text-slate-100 transition-colors duration-200">
      {/* Top Navigation Bar (Clean 1-row, 3-zone contract) */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#090D16]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#"
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 font-display font-extrabold text-base sm:text-lg tracking-tight text-slate-900 dark:text-white"
          >
            <Layers className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span>SLM TECHNOLOGY</span>
          </a>

          {/* Zone 2: Concise Nav Links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#work" className="hover:text-slate-950 dark:hover:text-white transition whitespace-nowrap shrink-0">
              {lang === 'en' ? 'Portfolio' : 'পোর্টফোলিও'}
            </a>
            <a href="#services" className="hover:text-slate-950 dark:hover:text-white transition whitespace-nowrap shrink-0">
              {lang === 'en' ? 'Services' : 'সার্ভিস'}
            </a>
            <a href="#process" className="hover:text-slate-950 dark:hover:text-white transition whitespace-nowrap shrink-0">
              {lang === 'en' ? 'Process' : 'কাজের প্রক্রিয়া'}
            </a>
            <a href="#developer" className="hover:text-slate-950 dark:hover:text-white transition whitespace-nowrap shrink-0">
              {lang === 'en' ? 'Developer' : 'ডেভেলপার'}
            </a>
          </nav>

          {/* Zone 3: Language, Theme & Primary Action */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'bn' ? 'en' : 'bn'))}
              aria-label="Switch Language"
              className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-100/80 hover:bg-slate-200/80 dark:bg-slate-800/80 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span className={lang === 'en' ? 'text-indigo-600 dark:text-indigo-400' : 'opacity-60'}>EN</span>
              <span className="opacity-35">/</span>
              <span className={lang === 'bn' ? 'text-indigo-600 dark:text-indigo-400' : 'opacity-60'}>বাংলা</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label="Toggle Dark or Light Mode"
              className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-100/80 hover:bg-slate-200/80 dark:bg-slate-800/80 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-indigo-600" />
              )}
              <span className="hidden sm:inline">
                {theme === 'dark'
                  ? lang === 'en' ? 'Light' : 'লাইট'
                  : lang === 'en' ? 'Dark' : 'ডার্ক'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => jumpToInquiry('both')}
              className="hidden md:inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{lang === 'en' ? 'Start a Project' : 'প্রজেক্ট শুরু করুন'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1320] px-4 py-4 space-y-3 animate-panel-in">
            <div className="flex flex-col space-y-2.5 text-sm font-medium text-slate-700 dark:text-slate-200">
              <a href="#work" onClick={() => setMobileMenuOpen(false)} className="py-1">
                {lang === 'en' ? 'Portfolio' : 'পোর্টফোলিও'}
              </a>
              <a href="#services" onClick={() => setMobileMenuOpen(false)} className="py-1">
                {lang === 'en' ? 'Services' : 'সার্ভিস'}
              </a>
              <a href="#process" onClick={() => setMobileMenuOpen(false)} className="py-1">
                {lang === 'en' ? 'Process' : 'কাজের প্রক্রিয়া'}
              </a>
              <a href="#developer" onClick={() => setMobileMenuOpen(false)} className="py-1">
                {lang === 'en' ? 'Developer' : 'ডেভেলপার'}
              </a>
            </div>
            <button
              type="button"
              onClick={() => jumpToInquiry('both')}
              className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold cursor-pointer"
            >
              {lang === 'en' ? 'Start a Project' : 'প্রজেক্ট শুরু করুন'}
            </button>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Split-Screen Editorial Hero */}
        <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800/80">
          <div className="absolute inset-0 bg-subtle-grid pointer-events-none" />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-14 md:pt-16 md:pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Typographic Column */}
              <div className="lg:col-span-6 space-y-6">
                <p className="text-xs sm:text-sm font-semibold text-indigo-600 dark:text-indigo-400">
                  {lang === 'en'
                    ? 'SLM TECHNOLOGY · App & Web Engineering · Dhaka'
                    : 'SLM TECHNOLOGY · অ্যাপ ও ওয়েব ইঞ্জিনিয়ারিং · ঢাকা'}
                </p>

                <h1 className="text-[clamp(2.2rem,4.3vw,3.65rem)] font-extrabold tracking-tight leading-[1.12] text-slate-950 dark:text-white text-balance">
                  {lang === 'en'
                    ? 'Custom Android Apps & Modern Websites Built for Real Growth'
                    : 'আপনার আইডিয়াকে বাস্তবে রূপ দিতে আধুনিক অ্যাপ ও ওয়েবসাইট'}
                </h1>

                <p className="text-base sm:text-[17px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
                  {lang === 'en'
                    ? 'I design and engineer fast, dependable mobile applications and responsive websites for both desktop and mobile screens—crafted cleanly so your business looks sharp and runs smoothly.'
                    : 'ব্যক্তিগত ও ব্যবসায়িক কাজের জন্য দ্রুতগতির অ্যান্ড্রয়েড অ্যাপ এবং মোবাইল ও ডেক্সটপ-ফ্রেন্ডলি আধুনিক ওয়েবসাইট তৈরি করি। নিচে আমার লাইভ প্রজেক্ট ও স্ক্রিনশটগুলো দেখুন এবং আপনার পরবর্তী প্রজেক্টের জন্য যোগাযোগ করুন।'}
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <button
                    type="button"
                    onClick={() => jumpToInquiry('both')}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition cursor-pointer"
                  >
                    <span>{lang === 'en' ? 'Start Your Project' : 'অ্যাপ বা ওয়েবসাইট তৈরি করুন'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#work"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-medium transition"
                  >
                    <span>{lang === 'en' ? 'Explore Portfolio' : 'প্রজেক্টগুলো দেখুন'}</span>
                  </a>
                </div>
              </div>

              {/* Right Animated Multi-Device Stage */}
              <div className="lg:col-span-6">
                <div className="device-stage relative min-h-[340px] sm:min-h-[410px] rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0F1624] p-5 sm:p-8 flex items-center justify-center overflow-hidden">
                  {/* Desktop Browser Backdrop Mockup */}
                  <div className="w-[92%] max-w-[520px] rounded-xl overflow-hidden border border-slate-300/80 dark:border-slate-700/80 bg-slate-900 shadow-2xl hero-float-main">
                    <div className="h-7 px-3 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-rose-400" />
                        <span className="w-2 h-2 rounded-full bg-amber-400" />
                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      </div>
                      <span className="ml-2 text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        slm-technology · web &amp; mobile showcase
                      </span>
                    </div>
                    <div className="relative aspect-[16/10] bg-slate-950 overflow-hidden">
                      <img
                        src={heroSlides.desktop}
                        alt="SLM Technology desktop workspace preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover opacity-85"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent flex flex-col justify-end p-5">
                        <p className="text-[11px] font-mono text-indigo-300">
                          Desktop · Tablet · Android
                        </p>
                        <p className="text-sm sm:text-base font-bold text-white mt-0.5">
                          {lang === 'en' ? 'Built for Every Screen Size' : 'প্রতিটি স্ক্রিনের জন্য নিখুঁত ডিজাইন'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Secondary Angled Mobile Screen */}
                  {secondaryHeroMobile && (
                    <div className="hidden sm:block absolute left-3 sm:left-6 bottom-5 w-[108px] md:w-[122px] rounded-[20px] p-1.5 bg-slate-900 border border-slate-700/90 shadow-xl -rotate-6 opacity-90 hero-float-side">
                      <div className="aspect-[9/19] rounded-[14px] overflow-hidden bg-slate-950">
                        <img
                          key={`hero-sec-${secondaryHeroMobile}`}
                          src={secondaryHeroMobile}
                          alt="Featured mobile application screen"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top animate-panel-in"
                        />
                      </div>
                    </div>
                  )}

                  {/* Primary Floating Mobile Device */}
                  <div className="absolute right-3 sm:right-6 bottom-3 sm:bottom-5 w-[124px] sm:w-[148px] md:w-[162px] rounded-[24px] p-1.5 bg-slate-900 dark:bg-slate-800 border border-slate-600/90 shadow-2xl hero-float-side">
                    <div className="mx-auto mb-1 w-10 h-1 rounded-full bg-slate-700" />
                    <div className="aspect-[9/19] rounded-[18px] overflow-hidden bg-slate-950">
                      <img
                        key={`hero-main-${activeHeroMobile}`}
                        src={activeHeroMobile}
                        alt="Featured SLM Technology Android application"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top animate-panel-in"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Full-Width Key Facts Strip Below Split */}
            <div className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-800/80 grid grid-cols-2 md:grid-cols-4 gap-6">
              <div>
                <p className="text-2xl sm:text-3xl font-bold font-display tabular-nums text-slate-950 dark:text-white">
                  {items.length > 0 ? items.length : '6'}+
                </p>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'en' ? 'Live Apps & Projects' : 'প্রকাশিত অ্যাপ ও প্রজেক্ট'}
                </p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-bold font-display text-slate-950 dark:text-white">
                  {lang === 'en' ? 'App + Web' : 'অ্যাপ ও ওয়েব'}
                </p>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'en' ? 'Desktop & Mobile Responsive' : 'ডেক্সটপ ও মোবাইল রেসপন্সিভ'}
                </p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-bold font-display text-slate-950 dark:text-white">
                  EN / বাংলা
                </p>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'en' ? 'Bilingual UX & Light/Dark Mode' : 'দ্বিভাষিক ইন্টারফেস ও থিম'}
                </p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-bold font-display text-slate-950 dark:text-white">
                  {lang === 'en' ? 'Direct' : 'সরাসরি'}
                </p>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'en' ? 'Official Releases & Support' : 'অফিসিয়াল সাপোর্ট ও আপডেট'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Subtle Animated Marquee Divider */}
        <div className="marquee-wrapper overflow-hidden border-b border-slate-200 dark:border-slate-800/80 bg-white/70 dark:bg-[#0C1220] py-3.5">
          <div className="marquee-track">
            {[...marqueeItems, ...marqueeItems].map((label, idx) => (
              <span
                key={`${label}-${idx}`}
                className="inline-flex items-center gap-6 px-6 text-xs sm:text-[13px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap"
              >
                <span>{label}</span>
                <span aria-hidden="true" className="text-indigo-500/60">·</span>
              </span>
            ))}
          </div>
        </div>

        {/* Portfolio Showcase Section (Android Apps + Responsive Websites) */}
        <section id="work" className="scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-10">
          <Reveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  {lang === 'en' ? 'Selected Portfolio' : 'নির্বাচিত কাজসমূহ'}
                </p>
                <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white text-balance">
                  {lang === 'en' ? 'Android Apps & Websites' : 'তৈরিকৃত অ্যান্ড্রয়েড অ্যাপ ও ওয়েবসাইট'}
                </h2>
                <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-300">
                  {lang === 'en'
                    ? 'Inspect real screens inside interactive phone and desktop frames. Click any screen to explore the full gallery.'
                    : 'প্রতিটি অ্যাপ ও ওয়েবসাইটের আসল স্ক্রিনশট ইন্টারেক্টিভ মোবাইল ও ডেক্সটপ ফ্রেমে দেখুন। বড় করে দেখতে যেকোনো স্ক্রিনে ক্লিক করুন।'}
                </p>
              </div>

              {/* Functional Segmented Filter Control */}
              <div
                className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/70 self-start"
                role="tablist"
                aria-label="Filter projects"
              >
                {(
                  [
                    { id: 'all', label: lang === 'en' ? `All (${items.length})` : `সব (${items.length})` },
                    { id: 'app', label: lang === 'en' ? `Apps (${appItems.length})` : `অ্যাপ (${appItems.length})` },
                    { id: 'website', label: lang === 'en' ? `Websites (${websiteItems.length})` : `ওয়েবসাইট (${websiteItems.length})` }
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={filter === tab.id}
                    onClick={() => setFilter(tab.id)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                      filter === tab.id
                        ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </Reveal>

          {loading ? (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-12 text-center text-sm text-slate-500">
              {lang === 'en' ? 'Loading portfolio projects...' : 'প্রজেক্টগুলো লোড হচ্ছে...'}
            </div>
          ) : loadError ? (
            <div className="rounded-3xl border border-rose-300 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/30 p-8 text-center text-sm text-rose-700 dark:text-rose-300">
              {loadError}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-12 text-center space-y-4">
              <Globe className="w-10 h-10 text-indigo-500/70 mx-auto" />
              <div className="space-y-1 max-w-md mx-auto">
                <p className="text-base font-bold text-slate-900 dark:text-white">
                  {filter === 'website'
                    ? lang === 'en' ? 'No websites published yet' : 'এখনো কোনো ওয়েবসাইট যুক্ত করা হয়নি'
                    : lang === 'en' ? 'No matching projects found' : 'কোনো প্রজেক্ট পাওয়া যায়নি'}
                </p>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  {filter === 'website'
                    ? lang === 'en'
                      ? 'Add your first website with desktop and mobile screenshots from the Admin Panel—it will automatically appear here with live device switching.'
                      : 'অ্যাডমিন প্যানেল থেকে ডেক্সটপ ও মোবাইল স্ক্রিনশটসহ আপনার প্রথম ওয়েবসাইট যুক্ত করুন—সেটি এখানে ডেক্সটপ ও মোবাইল প্রিভিউসহ দেখা যাবে।'
                    : ''}
                </p>
              </div>
              {filter === 'website' && (
                <a
                  href="admin.html"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
                >
                  <span>{lang === 'en' ? 'Open Admin Panel' : 'অ্যাডমিন প্যানেল খুলুন'}</span>
                </a>
              )}
            </div>
          ) : (
            <div className="space-y-8">
              {filteredItems.map((item, idx) => (
                <Reveal
                  key={item.id}
                  delayMs={highlightedId === item.id ? 0 : Math.min(idx * 60, 240)}
                  forceVisible={highlightedId === item.id}
                >
                  <ProjectCard
                    item={item}
                    index={idx}
                    lang={lang}
                    highlighted={highlightedId === item.id}
                    onOpenLightbox={(title, slides, startIndex) =>
                      setLightbox({ title, slides, index: startIndex })
                    }
                    onShare={(targetItem, latestTag) =>
                      setShareTarget({ item: targetItem, latestTag })
                    }
                    onRequestSimilar={(type, name) =>
                      jumpToInquiry(
                        type,
                        lang === 'en'
                          ? `I would like to build a similar ${type === 'website' ? 'website' : 'Android app'} like ${name}.`
                          : `আমি ${name}-এর মতো একটি ${type === 'website' ? 'ওয়েবসাইট' : 'অ্যান্ড্রয়েড অ্যাপ'} তৈরি করতে চাই।`
                      )
                    }
                  />
                </Reveal>
              ))}
            </div>
          )}
        </section>

        {/* Services Section (Asymmetric Editorial Bento Grid) */}
        <section id="services" className="scroll-mt-20 border-y border-slate-200 dark:border-slate-800/80 bg-white/60 dark:bg-[#0C1220]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-10">
            <Reveal>
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  {lang === 'en' ? 'Services & Capabilities' : 'সেবাসমূহ'}
                </p>
                <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white text-balance">
                  {lang === 'en'
                    ? 'What I Can Build for You'
                    : 'আপনার ব্যবসা বা উদ্যোগের জন্য যা তৈরি করি'}
                </h2>
                <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-300">
                  {lang === 'en'
                    ? 'From initial idea and UI design to deployment and maintenance, every product is crafted for speed, clarity, and reliability.'
                    : 'ধারণা থেকে শুরু করে ডিজাইন, ডেভেলপমেন্ট ও লঞ্চ—প্রতিটি প্রজেক্ট দ্রুতগতি, সুন্দর ইউজার ইন্টারফেস ও নির্ভরযোগ্যতার সাথে তৈরি করা হয়।'}
                </p>
              </div>
            </Reveal>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Featured Wide Card */}
              <Reveal className="lg:col-span-2">
                <div className="h-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400">01</span>
                      <Smartphone className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <h3 className="text-xl sm:text-2xl font-bold text-slate-950 dark:text-white">
                      {lang === 'en' ? 'Custom Android App Development' : 'কাস্টম অ্যান্ড্রয়েড অ্যাপ ডেভেলপমেন্ট'}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                      {lang === 'en'
                        ? 'Offline-first mobile apps, business management tools, trackers, portals, and utility apps with cloud sync, PDF reports, PIN/biometric security, and bilingual UI.'
                        : 'ব্যবসায়িক হিসাব, ট্র্যাকার, পোর্টাল বা ইউটিলিটি অ্যাপ—অফলাইন স্টোরেজ, ক্লাউড সিঙ্ক, PDF রিপোর্ট, পিন লক এবং বাংলা ও ইংরেজি সাপোর্টসহ সম্পূর্ণ রেডি অ্যাপ।'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => jumpToInquiry('app')}
                    className="self-start inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    <span>{lang === 'en' ? 'Request an Android App' : 'অ্যাপ তৈরির জন্য কথা বলুন'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </Reveal>

              {/* Card 02 */}
              <Reveal delayMs={60}>
                <div className="h-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400">02</span>
                      <Globe className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <h3 className="text-xl font-bold text-slate-950 dark:text-white">
                      {lang === 'en' ? 'Responsive Websites' : 'রেসপন্সিভ ওয়েবসাইট'}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {lang === 'en'
                        ? 'Fast business websites, portfolios, landing pages, and web dashboards that look crisp on both desktop and mobile screens.'
                        : 'আধুনিক ও দ্রুতগতির বিজনেস সাইট, পোর্টফোলিও ও ড্যাশবোর্ড—যা মোবাইল ও ডেক্সটপ দুই স্ক্রিনেই নিখুঁত দেখায়।'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => jumpToInquiry('website')}
                    className="self-start inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    <span>{lang === 'en' ? 'Request a Website' : 'ওয়েবসাইট তৈরি করুন'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </Reveal>

              {/* Card 03 */}
              <Reveal delayMs={90}>
                <div className="h-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-7 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400">03</span>
                    <Languages className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-950 dark:text-white">
                    {lang === 'en' ? 'Bilingual UI/UX & Theme Systems' : 'দ্বিভাষিক UI/UX ও ডার্ক/লাইট থিম'}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {lang === 'en'
                      ? 'Thoughtfully structured Bangla & English interfaces with Light/Dark themes and accessible contrast for effortless daily use.'
                      : 'বাংলা ও ইংরেজি ভাষায় সহজবোধ্য লেআউট, লাইট/ডার্ক মোড এবং পরিচ্ছন্ন ভিজ্যুয়াল ডিজাইন।'}
                  </p>
                </div>
              </Reveal>

              {/* Card 04 */}
              <Reveal delayMs={120} className="lg:col-span-2">
                <div className="h-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div className="space-y-2 max-w-xl">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400">04</span>
                      <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-950 dark:text-white">
                      {lang === 'en' ? 'Admin Panels, Updates & Support' : 'অ্যাডমিন প্যানেল, আপডেট ও রক্ষণাবেক্ষণ'}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {lang === 'en'
                        ? 'Self-managed admin dashboards, GitHub deployment workflows, release updates, and reliable post-launch technical support.'
                        : 'নিজেই কনটেন্ট ও ছবি আপডেট করার মতো সহজ অ্যাডমিন প্যানেল, GitHub রিলিজ অটোমেশন ও নির্ভরযোগ্য সাপোর্ট।'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => jumpToInquiry('other')}
                    className="self-start sm:self-center inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{lang === 'en' ? 'Get Consultation' : 'পরামর্শ নিন'}</span>
                  </button>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* Process Section */}
        <section id="process" className="scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-10">
          <Reveal>
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                {lang === 'en' ? 'How We Work' : 'কাজের প্রক্রিয়া'}
              </p>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white text-balance">
                {lang === 'en' ? 'Simple Four-Step Delivery' : 'সহজ ও স্বচ্ছ ৪টি ধাপে ডেলিভারি'}
              </h2>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 border-t border-slate-200 dark:border-slate-800 pt-8">
            {(
              [
                {
                  num: '01',
                  title: lang === 'en' ? 'Discuss Requirements' : 'প্রয়োজনীয়তা আলোচনা',
                  desc:
                    lang === 'en'
                      ? 'Share your app or website goal via form or WhatsApp to finalize features and timeline.'
                      : 'আপনার লক্ষ্য ও প্রয়োজনীয় ফিচার নিয়ে সংক্ষিপ্ত আলোচনায় পরিকল্পনা ও সময় নির্ধারণ করা হয়।'
                },
                {
                  num: '02',
                  title: lang === 'en' ? 'Design & Prototype' : 'UI/UX ডিজাইন',
                  desc:
                    lang === 'en'
                      ? 'Clean mobile and desktop layouts crafted around readability and user flow.'
                      : 'মোবাইল ও ডেক্সটপ দুই স্ক্রিনের জন্য সহজ ও আধুনিক ইন্টারফেস তৈরি করা হয়।'
                },
                {
                  num: '03',
                  title: lang === 'en' ? 'Build & Testing' : 'ডেভেলপমেন্ট ও টেস্টিং',
                  desc:
                    lang === 'en'
                      ? 'Engineered cleanly with thorough testing across devices for speed and stability.'
                      : 'দ্রুতগতি ও স্থায়িত্ব নিশ্চিত করতে বিভিন্ন ডিভাইসে পরীক্ষা করে ডেভেলপমেন্ট সম্পন্ন করা হয়।'
                },
                {
                  num: '04',
                  title: lang === 'en' ? 'Launch & Support' : 'লঞ্চ ও সাপোর্ট',
                  desc:
                    lang === 'en'
                      ? 'Direct APK/web launch along with documentation and ongoing update support.'
                      : 'সরাসরি লাইভ ডিপ্লয়মেন্ট, ব্যবহার নির্দেশিকা এবং পরবর্তী আপডেট সাপোর্ট প্রদান করা হয়।'
                }
              ] as const
            ).map((step, i) => (
              <Reveal key={step.num} delayMs={i * 70}>
                <div className="space-y-2.5">
                  <span className="text-xs font-mono font-medium text-indigo-600 dark:text-indigo-400">
                    {step.num}
                  </span>
                  <h3 className="text-base font-bold text-slate-950 dark:text-white">{step.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{step.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Conversion Callout */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
          <Reveal>
            <div className="rounded-3xl bg-slate-900 dark:bg-[#131B2E] border border-slate-800 px-6 py-10 sm:px-10 sm:py-12 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white text-balance">
                  {lang === 'en'
                    ? 'Ready to build your Android app or website?'
                    : 'আপনার নিজস্ব অ্যান্ড্রয়েড অ্যাপ বা ওয়েবসাইট তৈরি করতে চান?'}
                </h2>
                <p className="text-sm sm:text-[15px] text-slate-300">
                  {lang === 'en'
                    ? 'Send a quick message with your idea—get a practical roadmap and clear estimate.'
                    : 'আপনার আইডিয়াটি শেয়ার করুন—বাস্তবসম্মত পরিকল্পনা, সময় ও বাজেটসহ দ্রুত উত্তর পাবেন।'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => jumpToInquiry('both')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition cursor-pointer"
                >
                  <Mail className="w-4 h-4" />
                  <span>{lang === 'en' ? 'Request a Quote' : 'প্রজেক্ট অনুরোধ পাঠান'}</span>
                </button>
                <a
                  href="https://wa.me/8801737462871"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-100 text-sm font-semibold transition"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-400" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>
          </Reveal>
        </section>

        {/* Polished Developer Information & Inquiry Section */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
          <Reveal>
            <DeveloperSection
              lang={lang}
              expanded={devExpanded}
              onToggleExpanded={() => setDevExpanded((v) => !v)}
              inquiryType={inquiryType}
              onChangeInquiryType={setInquiryType}
              presetNote={presetNote}
            />
          </Reveal>
        </div>
      </main>

      {/* Quiet Footer (Preserves user's exact spelling & no GitHub/LinkedIn social links) */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080B13] py-10 text-xs text-slate-600 dark:text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
            <div>
              <p className="font-display font-bold text-sm text-slate-900 dark:text-white tracking-tight">
                SLM TECHNOLOGY
              </p>
              <p className="mt-1">
                {lang === 'en'
                  ? '28/1 Katherpool, Banianagar, Dhaka-1100, Bangladesh'
                  : '২৮/১ কাঠেরপুল, বানিয়ানগর, ঢাকা-১১০০, বাংলাদেশ'}
              </p>
            </div>
            <div className="flex flex-wrap justify-center md:justify-end gap-5 text-slate-700 dark:text-slate-300">
              <a href="tel:+8801737462871" className="hover:text-indigo-600 dark:hover:text-white transition font-mono tabular-nums">
                +8801737462871
              </a>
              <a href="https://wa.me/8801737462871" target="_blank" rel="noopener noreferrer" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition">
                WhatsApp
              </a>
              <a href="mailto:salimnaogaon@gmail.com" className="hover:text-indigo-600 dark:hover:text-white transition">
                salimnaogaon@gmail.com
              </a>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 pt-4 border-t border-slate-200/80 dark:border-slate-800/80 font-medium">
            <a href="https://www.facebook.com/salim.naogaon" target="_blank" rel="noopener noreferrer" className="hover:text-indigo-600 dark:hover:text-white transition">
              Facebook (salim.naogaon)
            </a>
            <a href="https://www.instagram.com/salim.naogaon" target="_blank" rel="noopener noreferrer" className="hover:text-indigo-600 dark:hover:text-white transition">
              Instagram (salim.naogaon)
            </a>
            <a href="https://www.youtube.com/@timetrails71" target="_blank" rel="noopener noreferrer" className="hover:text-indigo-600 dark:hover:text-white transition">
              Time Trails (@timetrails71)
            </a>
            <a href="https://www.youtube.com/@TechZone_71" target="_blank" rel="noopener noreferrer" className="hover:text-indigo-600 dark:hover:text-white transition">
              @TechZone_71
            </a>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 text-center text-slate-500">
            <p>
              {lang === 'en'
                ? '© 2026 SLM TECHNOLOGY · Md. Salim Hossain. All rights reserved.'
                : '© ২০২৬ SLM TECHNOLOGY · মোঃ সেলিম হোসেন। সর্বস্বত্ব সংরক্ষিত।'}
            </p>
            <span className="hidden sm:inline opacity-40" aria-hidden="true">·</span>
            <a
              href="admin.html"
              className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
            >
              <Lock className="w-3 h-3" />
              <span>{lang === 'en' ? 'Admin Panel' : 'অ্যাডমিন প্যানেল'}</span>
            </a>
          </div>
        </div>
      </footer>

      {/* Lightbox Gallery Modal */}
      {lightbox && (
        <LightboxModal
          title={lightbox.title}
          slides={lightbox.slides}
          activeIndex={lightbox.index}
          lang={lang}
          onClose={() => setLightbox(null)}
          onChangeIndex={(index) => setLightbox((prev) => (prev ? { ...prev, index } : null))}
        />
      )}

      {/* Share & Auto-Poster Modal */}
      {shareTarget && (
        <ShareModal
          item={shareTarget.item}
          initialLang={lang}
          latestTag={shareTarget.latestTag}
          onClose={() => setShareTarget(null)}
        />
      )}
    </div>
  );
};
