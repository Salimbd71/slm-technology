import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  Share2,
  X
} from 'lucide-react';
import { Lang, PortfolioItem } from '../types';
import { generateSharePoster, GeneratedPoster } from '../utils/posterGenerator';
import {
  buildFacebookShareUrl,
  buildSharePostText,
  buildTelegramShareUrl,
  buildWhatsappShareUrl,
  copyToClipboard,
  getSharePageUrl,
  pickPosterScreenshots
} from '../utils/share';

interface ShareModalProps {
  item: PortfolioItem;
  initialLang: Lang;
  latestTag?: string;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  item,
  initialLang,
  latestTag,
  onClose
}) => {
  const [postLang, setPostLang] = useState<Lang>(initialLang);
  const [shotOffset, setShotOffset] = useState(0);
  const [caption, setCaption] = useState(() => buildSharePostText(item, initialLang));
  const [poster, setPoster] = useState<GeneratedPoster | null>(null);
  const [posterLoading, setPosterLoading] = useState(true);
  const [posterError, setPosterError] = useState('');
  const [toast, setToast] = useState<{ type: 'ok' | 'info'; text: string } | null>(null);

  const shareUrl = useMemo(() => getSharePageUrl(item.id), [item.id]);
  const selectedShots = useMemo(
    () => pickPosterScreenshots(item, shotOffset, 5),
    [item, shotOffset]
  );

  const totalAvailableShots = useMemo(() => {
    const unique = new Set([
      ...(item.screenshots || []),
      ...(item.desktopScreenshots || []),
      ...(item.mobileScreenshots || [])
    ]);
    return unique.size;
  }, [item]);

  const canSwapShots = totalAvailableShots > 5;

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  // Close on Escape and lock background scroll
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  // Update caption when language toggles
  useEffect(() => {
    setCaption(buildSharePostText(item, postLang, shareUrl));
  }, [item, postLang, shareUrl]);

  // Generate high-res 4-5 screenshot poster whenever item, language, or screenshot offset changes
  useEffect(() => {
    let active = true;
    setPosterLoading(true);
    setPosterError('');

    generateSharePoster({
      item,
      lang: postLang,
      screenshotUrls: selectedShots,
      latestTag
    })
      .then((res) => {
        if (active) {
          setPoster(res);
          setPosterLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setPosterError(
            postLang === 'en'
              ? 'Could not generate poster preview right now.'
              : 'পোস্টার তৈরি করতে সমস্যা হয়েছে।'
          );
          setPosterLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [item, postLang, selectedShots, latestTag]);

  const showToast = (text: string, type: 'ok' | 'info' = 'ok') => {
    setToast({ text, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  const handleNativeShare = async () => {
    // Always copy caption first so apps like Facebook/Messenger that ignore text alongside images still let user paste it
    const copied = await copyToClipboard(caption);

    try {
      const shareDataWithFile: ShareData =
        poster && typeof navigator.canShare === 'function' && navigator.canShare({ files: [poster.file] })
          ? {
              title: item.name,
              text: caption,
              files: [poster.file]
            }
          : {
              title: item.name,
              text: caption,
              url: shareUrl
            };

      if (navigator.share) {
        await navigator.share(shareDataWithFile);
        showToast(
          postLang === 'en'
            ? copied
              ? 'Opened share sheet (post text also copied).'
              : 'Opened share sheet.'
            : copied
              ? 'শেয়ার মেনু ওপেন হয়েছে (টেক্সটও কপি করা হয়েছে)।'
              : 'শেয়ার মেনু ওপেন হয়েছে।'
        );
        return;
      }
    } catch (err) {
      // Ignore user cancel
      if (err instanceof Error && err.name === 'AbortError') return;
      // Fallback: try text+url share without file if file sharing was rejected by the browser/target
      try {
        await navigator.share({
          title: item.name,
          text: caption,
          url: shareUrl
        });
        return;
      } catch (err2) {
        if (err2 instanceof Error && err2.name === 'AbortError') return;
      }
    }

    showToast(
      postLang === 'en'
        ? 'Native share unavailable here — post text copied!'
        : 'এই ব্রাউজারে সরাসরি শেয়ার পাওয়া যায়নি — পোস্ট টেক্সট কপি হয়েছে!',
      'info'
    );
  };

  const handleDownloadPoster = () => {
    if (!poster) return;
    const url = URL.createObjectURL(poster.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = poster.file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(postLang === 'en' ? 'Poster saved to your device.' : 'পোস্টার ইমেজ ডাউনলোড হয়েছে।');
  };

  const handleCopyPost = async () => {
    const ok = await copyToClipboard(caption);
    if (ok) {
      showToast(postLang === 'en' ? 'Full post copied!' : 'সম্পূর্ণ পোস্ট কপি হয়েছে!');
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyToClipboard(shareUrl);
    if (ok) {
      showToast(postLang === 'en' ? 'Direct app link copied!' : 'ডিরেক্ট অ্যাপ লিংক কপি হয়েছে!');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-sm animate-panel-in"
      role="dialog"
      aria-modal="true"
      aria-label={`Share ${item.name}`}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1624] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-5 sm:px-7 py-4 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0F1624]/95 backdrop-blur">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate flex items-center gap-2">
              <Share2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>
                {postLang === 'en' ? `Share ${item.name}` : `${item.name} শেয়ার করুন`}
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {postLang === 'en'
                ? 'Auto-generated 5-screen poster & ready-to-post caption'
                : 'অটো-জেনারেটেড পোস্টার ও আকর্ষণীয় পোস্ট ক্যাপশন'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Post Language Switcher */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setPostLang('bn')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  postLang === 'bn'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setPostLang('en')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  postLang === 'en'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close share dialog"
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Live Poster Preview */}
          <div className="lg:col-span-5 space-y-3">
            <div className="relative aspect-[4/5] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700/80 bg-slate-950 flex items-center justify-center shadow-lg">
              {posterLoading ? (
                <div className="flex flex-col items-center gap-2.5 text-slate-300 text-xs px-4 text-center">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
                  <span>
                    {postLang === 'en'
                      ? 'Building poster with screenshots...'
                      : 'স্ক্রিনশট দিয়ে পোস্টার তৈরি হচ্ছে...'}
                  </span>
                </div>
              ) : posterError ? (
                <div className="flex flex-col items-center gap-2 text-slate-400 text-xs px-5 text-center">
                  <ImageIcon className="w-7 h-7 opacity-60" />
                  <span>{posterError}</span>
                </div>
              ) : (
                poster && (
                  <img
                    src={poster.dataUrl}
                    alt={`${item.name} promotional poster`}
                    className="w-full h-full object-contain"
                  />
                )
              )}
            </div>

            <div className="flex items-center gap-2">
              {canSwapShots && (
                <button
                  type="button"
                  onClick={() => setShotOffset((prev) => prev + 2)}
                  disabled={posterLoading}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${posterLoading ? 'animate-spin' : ''}`} />
                  <span>{postLang === 'en' ? 'Swap Screenshots' : 'অন্য স্ক্রিনশট নিন'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleDownloadPoster}
                disabled={!poster || posterLoading}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{postLang === 'en' ? 'Save Poster' : 'পোস্টার সেভ'}</span>
              </button>
            </div>
          </div>

          {/* Right: Caption & Share Controls */}
          <div className="lg:col-span-7 space-y-4">
            {/* Editable Post Text */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="share-caption-input"
                  className="font-semibold text-slate-700 dark:text-slate-300"
                >
                  {postLang === 'en' ? 'Post Caption (Editable)' : 'পোস্টের লেখা (চাইলে এডিট করুন)'}
                </label>
                {poster && !posterLoading && (
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {poster.usedCount} {postLang === 'en' ? 'screens in poster' : 'টি স্ক্রিনশট'}
                  </span>
                )}
              </div>
              <textarea
                id="share-caption-input"
                rows={9}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/80 px-3.5 py-3 text-xs sm:text-[13px] leading-relaxed text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Direct Link Box */}
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3 py-2">
              <Link2 className="w-4 h-4 text-indigo-500 shrink-0" />
              <span className="text-xs font-mono text-slate-600 dark:text-slate-300 truncate flex-1">
                {shareUrl}
              </span>
              <button
                type="button"
                onClick={handleCopyLink}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {postLang === 'en' ? 'Copy Link' : 'লিংক কপি'}
              </button>
            </div>

            {/* Primary Android / Native Share Button */}
            <button
              type="button"
              onClick={handleNativeShare}
              disabled={posterLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>
                {canNativeShare
                  ? postLang === 'en'
                    ? 'Share Poster & Post (Phone Apps)'
                    : 'পোস্টারসহ শেয়ার করুন (সোশ্যাল অ্যাপস)'
                  : postLang === 'en'
                    ? 'Copy Post & Share'
                    : 'পোস্ট কপি করে শেয়ার করুন'}
              </span>
            </button>

            <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
              {postLang === 'en'
                ? 'Tip: On Android, tapping Share opens WhatsApp, Facebook, Messenger, Telegram, etc. with your 5-screen poster. The post text is also auto-copied in case an app hides captions.'
                : 'টিপস: মোবাইলে শেয়ার বাটনে ক্লিক করলে WhatsApp, Facebook, Messenger, Telegram ইত্যাদি শো করবে। কোনো অ্যাপ ছবির সাথে টেক্সট বাদ দিলে ক্লিপবোর্ড থেকে পেস্ট করলেই হবে।'}
            </p>

            {/* Quick Action Buttons */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleCopyPost}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{postLang === 'en' ? 'Copy Post' : 'কপি পোস্ট'}</span>
              </button>

              <a
                href={buildWhatsappShareUrl(caption)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-xs font-semibold text-emerald-700 dark:text-emerald-300 transition"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>

              <a
                href={buildFacebookShareUrl(shareUrl, caption)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-blue-500/40 bg-blue-500/10 hover:bg-blue-500/20 text-xs font-semibold text-blue-700 dark:text-blue-300 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Facebook</span>
              </a>

              <a
                href={buildTelegramShareUrl(shareUrl, caption)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-xs font-semibold text-sky-700 dark:text-sky-300 transition"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Telegram</span>
              </a>
            </div>

            {toast && (
              <div
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium border animate-panel-in ${
                  toast.type === 'ok'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500/35 text-emerald-800 dark:text-emerald-300'
                    : 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-500/35 text-indigo-800 dark:text-indigo-300'
                }`}
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>{toast.text}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
