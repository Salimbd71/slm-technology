import { Lang, PortfolioItem } from '../types';

export const DEFAULT_SITE_URL = 'https://salimbd71.github.io/slm-technology';

export function getCanonicalSiteBase(): string {
  if (typeof window === 'undefined') return DEFAULT_SITE_URL;
  try {
    const host = window.location.hostname.toLowerCase();
    // Never leak temporary preview/dev URLs into share captions or QR codes
    if (
      !host ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('.run.app') ||
      host.endsWith('.local')
    ) {
      return DEFAULT_SITE_URL;
    }
    const url = new URL('./', window.location.href);
    return url.href.replace(/\/$/, '');
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export function getDirectAppUrl(itemId: string): string {
  const base = getCanonicalSiteBase();
  return `${base}/?app=${encodeURIComponent(itemId)}`;
}

export function getSharePageUrl(itemId: string): string {
  const base = getCanonicalSiteBase();
  return `${base}/share/${encodeURIComponent(itemId)}.html`;
}

export function getDisplayShortLink(itemId: string): string {
  try {
    const u = new URL(getDirectAppUrl(itemId));
    const path = u.pathname.replace(/\/+$/, '');
    return `${u.hostname}${path}?app=${itemId}`;
  } catch {
    return `salimbd71.github.io/slm-technology?app=${itemId}`;
  }
}

export function pickPosterScreenshots(item: PortfolioItem, offset = 0, count = 5): string[] {
  const isWebsite = item.type === 'website';
  const desk = Array.isArray(item.desktopScreenshots) ? item.desktopScreenshots.filter(Boolean) : [];
  const mob = Array.isArray(item.mobileScreenshots) ? item.mobileScreenshots.filter(Boolean) : [];
  const all = Array.isArray(item.screenshots) ? item.screenshots.filter(Boolean) : [];

  const rotate = <T,>(arr: T[], shift: number): T[] => {
    if (!arr.length) return [];
    const s = ((shift % arr.length) + arr.length) % arr.length;
    return [...arr.slice(s), ...arr.slice(0, s)];
  };

  if (isWebsite) {
    const deskRot = rotate(desk.length ? desk : all, offset);
    const mobRot = rotate(mob.length ? mob : [], offset);
    // Reserve up to 3 desktop + 2 mobile (total 5) when both exist
    if (deskRot.length && mobRot.length) {
      const pickedDesk = deskRot.slice(0, Math.min(3, deskRot.length));
      const pickedMob = mobRot.slice(0, Math.min(count - pickedDesk.length, mobRot.length));
      return [...pickedDesk, ...pickedMob].slice(0, count);
    }
    return rotate(all, offset).slice(0, count);
  }

  const pool = mob.length ? mob : all;
  return rotate(pool, offset).slice(0, count);
}

export function buildSharePostText(item: PortfolioItem, lang: Lang, linkUrl?: string): string {
  const isWebsite = item.type === 'website';
  const shareLink = linkUrl || getSharePageUrl(item.id);
  const descRaw = (lang === 'en' ? item.description.en : item.description.bn) || '';
  const shortDesc =
    descRaw.length > 210 ? `${descRaw.slice(0, 207).replace(/\s+\S*$/, '')}...` : descRaw;

  const feats = (lang === 'en' ? item.features.en : item.features.bn)
    .filter(Boolean)
    .slice(0, 6);

  if (lang === 'en') {
    const header = isWebsite
      ? `🌐 ${item.name} — Modern Responsive Website`
      : `🚀 ${item.name} — Smart Android App`;
    const featBlock = feats.map((f) => `✅ ${f}`).join('\n');
    const cta = isWebsite
      ? `🔗 View Live & Screenshots:`
      : `📲 Free Download & Screenshots:`;
    return [
      header,
      item.subtitle ? item.subtitle : '',
      '',
      shortDesc,
      '',
      feats.length ? `✨ Key Features:\n${featBlock}` : '',
      '',
      `${cta}\n${shareLink}`,
      '',
      '— Built by Md. Salim Hossain | SLM TECHNOLOGY'
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n')
      .trim();
  }

  const header = isWebsite
    ? `🌐 ${item.name} — আধুনিক রেসপন্সিভ ওয়েবসাইট`
    : `🚀 ${item.name} — দারুণ অ্যান্ড্রয়েড অ্যাপ`;
  const featBlock = feats.map((f) => `✅ ${f}`).join('\n');
  const cta = isWebsite
    ? `🔗 লাইভ ওয়েবসাইট ও স্ক্রিনশট দেখুন:`
    : `📲 ডাউনলোড ও বিস্তারিত স্ক্রিনশট দেখুন:`;

  return [
    header,
    item.subtitle ? item.subtitle : '',
    '',
    shortDesc,
    '',
    feats.length ? `✨ প্রধান ফিচারসমূহ:\n${featBlock}` : '',
    '',
    `${cta}\n${shareLink}`,
    '',
    '— ডেভেলপার: মোঃ সেলিম হোসেন | SLM TECHNOLOGY'
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n')
    .trim();
}

export function buildWhatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildFacebookShareUrl(url: string, quote: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(quote)}`;
}

export function buildTelegramShareUrl(url: string, text: string): string {
  return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
