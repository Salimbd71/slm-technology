import { AccentColor, Lang, PortfolioItem } from '../types';
import { getDirectAppUrl } from './share';
import { drawQrCodeOnCanvas } from './qrCode';

interface AccentPalette {
  primary: string;
  secondary: string;
  glow: string;
  soft: string;
  border: string;
}

const POSTER_PALETTES: Record<AccentColor, AccentPalette> = {
  indigo: {
    primary: '#6366f1',
    secondary: '#38bdf8',
    glow: 'rgba(99, 102, 241, 0.32)',
    soft: 'rgba(99, 102, 241, 0.16)',
    border: 'rgba(129, 140, 248, 0.45)'
  },
  teal: {
    primary: '#14b8a6',
    secondary: '#38bdf8',
    glow: 'rgba(20, 184, 166, 0.30)',
    soft: 'rgba(20, 184, 166, 0.16)',
    border: 'rgba(45, 212, 191, 0.45)'
  },
  emerald: {
    primary: '#10b981',
    secondary: '#34d399',
    glow: 'rgba(16, 185, 129, 0.30)',
    soft: 'rgba(16, 185, 129, 0.16)',
    border: 'rgba(52, 211, 153, 0.45)'
  },
  blue: {
    primary: '#3b82f6',
    secondary: '#60a5fa',
    glow: 'rgba(59, 130, 246, 0.32)',
    soft: 'rgba(59, 130, 246, 0.16)',
    border: 'rgba(96, 165, 250, 0.45)'
  },
  amber: {
    primary: '#f59e0b',
    secondary: '#fbbf24',
    glow: 'rgba(245, 158, 11, 0.28)',
    soft: 'rgba(245, 158, 11, 0.16)',
    border: 'rgba(251, 191, 36, 0.45)'
  },
  rose: {
    primary: '#f43f5e',
    secondary: '#fb7185',
    glow: 'rgba(244, 63, 94, 0.30)',
    soft: 'rgba(244, 63, 94, 0.16)',
    border: 'rgba(251, 113, 133, 0.45)'
  }
};

export interface GeneratedPoster {
  blob: Blob;
  file: File;
  dataUrl: string;
  usedCount: number;
}

function isSameOriginUrl(src: string): boolean {
  try {
    return new URL(src, window.location.href).origin === window.location.origin;
  } catch {
    return true;
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!isSameOriginUrl(src)) {
      img.crossOrigin = 'anonymous';
    }
    const timer = window.setTimeout(() => resolve(null), 9000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  alignTop = true
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / Math.max(1, h);
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = alignTop ? 0 : (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        // Put remaining text on last line and ellipsize if needed
        const rest = [current, ...words.slice(i + 1)].join(' ');
        let clipped = rest;
        while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
          clipped = clipped.slice(0, -1).trimEnd();
        }
        lines.push(clipped === rest ? rest : `${clipped}…`);
        return lines;
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawPhoneMockup(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  width: number,
  angleDeg: number,
  accentBorder: string,
  emphasis = 1
) {
  const height = Math.round(width * 2.04);
  const bezel = Math.max(7, Math.round(width * 0.042));
  const outerR = Math.round(width * 0.14);
  const innerR = Math.max(10, outerR - bezel + 2);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angleDeg * Math.PI) / 180);

  // Drop shadow
  ctx.shadowColor = `rgba(2, 6, 23, ${0.55 + emphasis * 0.2})`;
  ctx.shadowBlur = 32 + emphasis * 22;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 18 + emphasis * 8;

  // Chassis
  const grad = ctx.createLinearGradient(-width / 2, -height / 2, width / 2, height / 2);
  grad.addColorStop(0, '#334155');
  grad.addColorStop(0.5, '#0f172a');
  grad.addColorStop(1, '#1e293b');
  roundRectPath(ctx, -width / 2, -height / 2, width, height, outerR);
  ctx.fillStyle = grad;
  ctx.fill();

  // Clear shadow for inner stroke & content
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = emphasis >= 1 ? 2.2 : 1.3;
  ctx.strokeStyle = emphasis >= 1 ? accentBorder : 'rgba(148, 163, 184, 0.32)';
  ctx.stroke();

  // Screen clip
  const sx = -width / 2 + bezel;
  const sy = -height / 2 + bezel;
  const sw = width - bezel * 2;
  const sh = height - bezel * 2;

  ctx.save();
  roundRectPath(ctx, sx, sy, sw, sh, innerR);
  ctx.clip();
  ctx.fillStyle = '#020617';
  ctx.fillRect(sx, sy, sw, sh);
  drawCoverImage(ctx, img, sx, sy, sw, sh, true);
  ctx.restore();

  // Subtle top speaker pill
  const notchW = width * 0.24;
  const notchH = Math.max(4, bezel * 0.48);
  roundRectPath(ctx, -notchW / 2, sy + 6, notchW, notchH, notchH / 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fill();

  // Glass rim gloss
  const gloss = ctx.createLinearGradient(-width / 2, -height / 2, width / 2, height / 2);
  gloss.addColorStop(0, 'rgba(255,255,255,0.14)');
  gloss.addColorStop(0.35, 'rgba(255,255,255,0)');
  gloss.addColorStop(1, 'rgba(255,255,255,0.04)');
  roundRectPath(ctx, -width / 2, -height / 2, width, height, outerR);
  ctx.fillStyle = gloss;
  ctx.fill();

  ctx.restore();
}

function drawBrowserMockup(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  width: number,
  angleDeg: number,
  domain: string,
  accentBorder: string,
  emphasis = 1
) {
  const barH = Math.max(22, Math.round(width * 0.052));
  const contentH = Math.round(width * 0.6);
  const height = barH + contentH;
  const outerR = Math.round(width * 0.032);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angleDeg * Math.PI) / 180);

  ctx.shadowColor = `rgba(2, 6, 23, ${0.5 + emphasis * 0.22})`;
  ctx.shadowBlur = 28 + emphasis * 20;
  ctx.shadowOffsetY = 16 + emphasis * 6;

  roundRectPath(ctx, -width / 2, -height / 2, width, height, outerR);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Clip inner frame
  ctx.save();
  roundRectPath(ctx, -width / 2, -height / 2, width, height, outerR);
  ctx.clip();

  // Top browser bar
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-width / 2, -height / 2, width, barH);

  // Traffic dots
  const dotR = Math.max(3, barH * 0.16);
  const dotY = -height / 2 + barH / 2;
  const dotStartX = -width / 2 + 16;
  const dotColors = ['#fb7185', '#fbbf24', '#34d399'];
  dotColors.forEach((c, idx) => {
    ctx.beginPath();
    ctx.arc(dotStartX + idx * (dotR * 3.1), dotY, dotR, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  });

  // Mini address bar
  const addrX = dotStartX + dotR * 11;
  const addrW = Math.min(width * 0.56, width - (addrX + width / 2) - 18);
  const addrH = barH * 0.58;
  roundRectPath(ctx, addrX, dotY - addrH / 2, addrW, addrH, 6);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fill();
  if (addrW > 70 && domain) {
    ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
    ctx.font = `500 ${Math.max(10, Math.round(barH * 0.36))}px "JetBrains Mono", monospace`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(domain.slice(0, 34), addrX + 10, dotY + 0.5);
  }

  // Screenshot image
  drawCoverImage(ctx, img, -width / 2, -height / 2 + barH, width, contentH, true);
  ctx.restore();

  // Outer border
  roundRectPath(ctx, -width / 2, -height / 2, width, height, outerR);
  ctx.lineWidth = emphasis >= 1 ? 2 : 1.2;
  ctx.strokeStyle = emphasis >= 1 ? accentBorder : 'rgba(148, 163, 184, 0.3)';
  ctx.stroke();

  ctx.restore();
}

export async function generateSharePoster(params: {
  item: PortfolioItem;
  lang: Lang;
  screenshotUrls: string[];
  latestTag?: string;
}): Promise<GeneratedPoster> {
  const { item, lang, screenshotUrls, latestTag } = params;
  const isWebsite = item.type === 'website';
  const palette = POSTER_PALETTES[item.accent] || POSTER_PALETTES.indigo;

  // Ensure web fonts (including Hind Siliguri for Bangla) are ready before drawing
  try {
    if (document.fonts?.ready) {
      await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
    }
  } catch {
    // Continue gracefully
  }

  const width = 1200;
  const height = 1500;
  const scale = 2; // Ultra-HD 2400 x 3000 export for crisp text & social-media-proof QR code
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Preload icon & 4-5 screenshots in parallel
  const iconPromise = item.iconImage ? loadImage(item.iconImage) : Promise.resolve(null);
  const shotsPromises = screenshotUrls.slice(0, 5).map((u) => loadImage(u));
  const [iconImg, loadedShotsRaw] = await Promise.all([iconPromise, Promise.all(shotsPromises)]);
  const shots = loadedShotsRaw.filter((img): img is HTMLImageElement => img !== null);

  // Determine how many are desktop vs mobile for websites
  const desktopSet = new Set(item.desktopScreenshots || []);
  const websiteDesktopImgs: HTMLImageElement[] = [];
  const websiteMobileImgs: HTMLImageElement[] = [];
  if (isWebsite) {
    screenshotUrls.slice(0, 5).forEach((url, idx) => {
      const loaded = loadedShotsRaw[idx];
      if (!loaded) return;
      if (desktopSet.has(url) || loaded.naturalWidth >= loaded.naturalHeight) {
        websiteDesktopImgs.push(loaded);
      } else {
        websiteMobileImgs.push(loaded);
      }
    });
  }

  // ===== 1. STUDIO BACKGROUND =====
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#070b14');
  bg.addColorStop(0.45, '#0c1324');
  bg.addColorStop(1, '#060911');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Ambient accent radial glows
  const glow1 = ctx.createRadialGradient(width * 0.5, 620, 40, width * 0.5, 620, 620);
  glow1.addColorStop(0, palette.glow);
  glow1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, width, height);

  const glow2 = ctx.createRadialGradient(140, 140, 20, 140, 140, 480);
  glow2.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
  glow2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural dot grid
  ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
  for (let gx = 40; gx < width; gx += 44) {
    for (let gy = 40; gy < height; gy += 44) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Outer sleek inset border
  roundRectPath(ctx, 28, 28, width - 56, height - 56, 36);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.stroke();

  // ===== 2. TOP BRAND BAR =====
  const padX = 74;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  // Brand icon squares
  ctx.fillStyle = palette.primary;
  roundRectPath(ctx, padX, 70, 32, 32, 9);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 18px "Plus Jakarta Sans", "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('S', padX + 16, 87);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 22px "Plus Jakarta Sans", "DM Sans", sans-serif';
  ctx.fillText('SLM TECHNOLOGY', padX + 46, 86);

  // Right-aligned metadata label
  const typeLabel = isWebsite
    ? lang === 'en'
      ? 'RESPONSIVE WEBSITE'
      : 'রেসপন্সিভ ওয়েবসাইট'
    : latestTag
      ? `ANDROID APP · ${latestTag}`
      : lang === 'en'
        ? 'ANDROID APPLICATION'
        : 'অ্যান্ড্রয়েড অ্যাপ্লিকেশন';

  ctx.font = '600 17px "JetBrains Mono", "Hind Siliguri", monospace';
  const badgeW = Math.max(190, ctx.measureText(typeLabel).width + 38);
  roundRectPath(ctx, width - padX - badgeW, 64, badgeW, 42, 12);
  ctx.fillStyle = palette.soft;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = palette.border;
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'center';
  ctx.fillText(typeLabel, width - padX - badgeW / 2, 86);

  // ===== 3. APP / PROJECT HEADER =====
  const headerY = 148;
  const iconSize = 104;

  // Icon with soft ring
  ctx.save();
  roundRectPath(ctx, padX, headerY, iconSize, iconSize, 26);
  ctx.fillStyle = iconImg ? '#ffffff' : palette.soft;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = palette.border;
  ctx.stroke();
  ctx.clip();
  if (iconImg) {
    drawCoverImage(ctx, iconImg, padX, headerY, iconSize, iconSize, false);
  } else {
    ctx.fillStyle = palette.primary;
    ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((item.name || 'S').charAt(0).toUpperCase(), padX + iconSize / 2, headerY + iconSize / 2 + 2);
  }
  ctx.restore();

  // Title & tagline next to icon
  const textX = padX + iconSize + 28;
  const textMaxW = width - textX - padX;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  const titleLines = wrapText(ctx, item.name, textMaxW, 1);
  ctx.fillText(titleLines[0] || item.name, textX, headerY + 2);

  const subSource =
    item.subtitle || (lang === 'en' ? item.description.en : item.description.bn);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 24px "DM Sans", "Hind Siliguri", sans-serif';
  const subLines = wrapText(ctx, subSource, textMaxW, 2);
  subLines.forEach((line, i) => {
    ctx.fillText(line, textX, headerY + 66 + i * 32);
  });

  // Divider line
  const divGrad = ctx.createLinearGradient(padX, 0, width - padX, 0);
  divGrad.addColorStop(0, palette.primary);
  divGrad.addColorStop(0.55, 'rgba(148, 163, 184, 0.25)');
  divGrad.addColorStop(1, 'rgba(148, 163, 184, 0)');
  ctx.fillStyle = divGrad;
  ctx.fillRect(padX, 294, width - padX * 2, 2);

  // ===== 4. SHOWCASE STAGE (4-5 REAL SCREENSHOTS IN STUDIO FAN) =====
  const stageTop = 320;
  const stageH = 605;
  const stageCenterY = stageTop + stageH / 2 + 6;
  const stageCenterX = width / 2;

  // Soft stage halo plate
  roundRectPath(ctx, padX, stageTop, width - padX * 2, stageH, 30);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.stroke();

  if (shots.length === 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 28px "DM Sans", "Hind Siliguri", sans-serif';
    ctx.fillText(item.name, stageCenterX, stageCenterY);
  } else if (isWebsite && websiteDesktopImgs.length > 0) {
    let domain = 'slm-technology';
    try {
      domain = item.liveUrl ? new URL(item.liveUrl).hostname : 'slm-technology';
    } catch {}

    // Secondary desktop browser frames in the background (up to 2)
    if (websiteDesktopImgs[1]) {
      drawBrowserMockup(ctx, websiteDesktopImgs[1], stageCenterX - 245, stageCenterY - 82, 430, -5.5, domain, palette.border, 0.35);
    }
    if (websiteDesktopImgs[2]) {
      drawBrowserMockup(ctx, websiteDesktopImgs[2], stageCenterX + 245, stageCenterY - 82, 430, 5.5, domain, palette.border, 0.35);
    }
    // Primary center desktop browser frame
    drawBrowserMockup(ctx, websiteDesktopImgs[0], stageCenterX, stageCenterY + 6, 610, 0, domain, palette.border, 1);

    // Floating mobile frames flanking corners (up to 2)
    if (websiteMobileImgs[0]) {
      drawPhoneMockup(ctx, websiteMobileImgs[0], stageCenterX - 385, stageCenterY + 86, 178, -6, palette.border, 0.9);
    }
    if (websiteMobileImgs[1]) {
      drawPhoneMockup(ctx, websiteMobileImgs[1], stageCenterX + 385, stageCenterY + 86, 178, 6, palette.border, 0.9);
    }
  } else {
    // ANDROID APP: 5-phone layered 3D studio fan (back outer → mid flank → center hero)
    const n = shots.length;
    if (n >= 5) {
      drawPhoneMockup(ctx, shots[3], stageCenterX - 380, stageCenterY + 34, 184, -12, palette.border, 0.25);
      drawPhoneMockup(ctx, shots[4], stageCenterX + 380, stageCenterY + 34, 184, 12, palette.border, 0.25);
      drawPhoneMockup(ctx, shots[1], stageCenterX - 208, stageCenterY + 14, 214, -6, palette.border, 0.65);
      drawPhoneMockup(ctx, shots[2], stageCenterX + 208, stageCenterY + 14, 214, 6, palette.border, 0.65);
      drawPhoneMockup(ctx, shots[0], stageCenterX, stageCenterY - 4, 248, 0, palette.border, 1);
    } else if (n === 4) {
      drawPhoneMockup(ctx, shots[2], stageCenterX - 340, stageCenterY + 26, 198, -10, palette.border, 0.35);
      drawPhoneMockup(ctx, shots[3], stageCenterX + 340, stageCenterY + 26, 198, 10, palette.border, 0.35);
      drawPhoneMockup(ctx, shots[1], stageCenterX - 165, stageCenterY + 8, 224, -4, palette.border, 0.72);
      drawPhoneMockup(ctx, shots[0], stageCenterX + 105, stageCenterY - 4, 244, 2, palette.border, 1);
    } else if (n === 3) {
      drawPhoneMockup(ctx, shots[1], stageCenterX - 260, stageCenterY + 18, 218, -7, palette.border, 0.6);
      drawPhoneMockup(ctx, shots[2], stageCenterX + 260, stageCenterY + 18, 218, 7, palette.border, 0.6);
      drawPhoneMockup(ctx, shots[0], stageCenterX, stageCenterY - 4, 250, 0, palette.border, 1);
    } else if (n === 2) {
      drawPhoneMockup(ctx, shots[1], stageCenterX + 145, stageCenterY + 14, 226, 5, palette.border, 0.7);
      drawPhoneMockup(ctx, shots[0], stageCenterX - 125, stageCenterY - 4, 246, -3, palette.border, 1);
    } else {
      drawPhoneMockup(ctx, shots[0], stageCenterX, stageCenterY, 256, 0, palette.border, 1);
    }
  }

  // ===== 5. KEY FEATURES GLASS PANEL =====
  const featBoxY = 936;
  const featBoxH = 298;
  roundRectPath(ctx, padX, featBoxY, width - padX * 2, featBoxH, 28);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = palette.secondary;
  ctx.font = '700 20px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  ctx.fillText(
    lang === 'en' ? 'KEY HIGHLIGHTS' : 'প্রধান বৈশিষ্ট্যসমূহ',
    padX + 34,
    featBoxY + 22
  );

  // Subtle right count indicator
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
  ctx.font = '500 17px "JetBrains Mono", monospace';
  ctx.fillText(`${shots.length} ${shots.length === 1 ? 'SCREEN' : 'SCREENS'}`, width - padX - 34, featBoxY + 24);

  const feats = (lang === 'en' ? item.features.en : item.features.bn).filter(Boolean).slice(0, 6);
  const colGap = 40;
  const innerW = width - padX * 2 - 68;
  const colW = (innerW - colGap) / 2;
  const rowStartY = featBoxY + 64;
  const rowH = 71;

  feats.forEach((feat, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const fx = padX + 34 + col * (colW + colGap);
    const fy = rowStartY + row * rowH;

    // Check circle
    ctx.beginPath();
    ctx.arc(fx + 14, fy + 18, 13, 0, Math.PI * 2);
    ctx.fillStyle = palette.soft;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = palette.primary;
    ctx.stroke();

    // Check tick
    ctx.beginPath();
    ctx.moveTo(fx + 8.5, fy + 18);
    ctx.lineTo(fx + 12.5, fy + 22);
    ctx.lineTo(fx + 19.5, fy + 13.5);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Feature label
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 22px "DM Sans", "Hind Siliguri", sans-serif';
    const lines = wrapText(ctx, feat, colW - 40, 2);
    lines.forEach((line, li) => {
      ctx.fillText(line, fx + 40, fy + 3 + li * 26);
    });
  });

  // ===== 6. BOTTOM CONVERSION FOOTER WITH LARGE HD SCANNABLE QR CODE =====
  const ctaY = 1260;
  const ctaH = 186;
  const ctaGrad = ctx.createLinearGradient(padX, ctaY, width - padX, ctaY + ctaH);
  ctaGrad.addColorStop(0, palette.primary);
  ctaGrad.addColorStop(0.65, '#312e81');
  ctaGrad.addColorStop(1, '#0f172a');
  roundRectPath(ctx, padX, ctaY, width - padX * 2, ctaH, 28);
  ctx.fillStyle = ctaGrad;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.stroke();

  // Right-side oversized crisp white QR card (312 x 312 physical px at 2x scale)
  const qrCardSize = 156;
  const qrCardX = width - padX - qrCardSize - 15;
  const qrCardY = ctaY + (ctaH - qrCardSize) / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(2, 6, 23, 0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundRectPath(ctx, qrCardX, qrCardY, qrCardSize, qrCardSize, 18);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  // Direct link encodes straight to this app card on the live portfolio
  const qrTargetUrl = getDirectAppUrl(item.id);
  const qrInnerPad = 4;
  drawQrCodeOnCanvas(
    ctx,
    qrTargetUrl,
    qrCardX + qrInnerPad,
    qrCardY + qrInnerPad,
    qrCardSize - qrInnerPad * 2,
    { fg: '#000000', bg: '#ffffff', quietModules: 3, scale }
  );

  // Left-side CTA copy (no long URL to type!)
  const ctaTextMaxW = qrCardX - (padX + 34) - 28;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  const ctaHeading = isWebsite
    ? lang === 'en'
      ? 'Explore Live Website & Preview'
      : 'লাইভ ওয়েবসাইট দেখতে ভিজিট করুন'
    : lang === 'en'
      ? 'Download Official App Free'
      : 'অ্যাপটি ডাউনলোড করতে চাইলে';
  ctx.fillText(wrapText(ctx, ctaHeading, ctaTextMaxW, 1)[0] || ctaHeading, padX + 34, ctaY + 32);

  ctx.fillStyle = 'rgba(241, 245, 249, 0.96)';
  ctx.font = '600 23px "DM Sans", "Hind Siliguri", sans-serif';
  const ctaSub = isWebsite
    ? lang === 'en'
      ? 'Visit link is in the comments · Or scan QR code →'
      : 'ভিজিট লিংক কমেন্টে দেওয়া আছে · অথবা স্ক্যান করুন →'
    : lang === 'en'
      ? 'Download link is in the comments · Or scan QR code →'
      : 'ডাউনলোড লিংক কমেন্টে দেওয়া আছে · অথবা স্ক্যান করুন →';
  ctx.fillText(wrapText(ctx, ctaSub, ctaTextMaxW, 1)[0] || ctaSub, padX + 34, ctaY + 84);

  // Subtle developer credit line
  ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
  ctx.font = '500 19px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  ctx.fillText(
    lang === 'en'
      ? 'SLM TECHNOLOGY  ·  By Md. Salim Hossain'
      : 'SLM TECHNOLOGY  ·  মোঃ সেলিম হোসেন',
    padX + 34,
    ctaY + 128
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to export poster PNG'))),
      'image/png'
    );
  });

  const safeName = String(item.id || 'app').replace(/[^a-zA-Z0-9_-]/g, '-');
  const file = new File([blob], `${safeName}-poster-hd.png`, { type: 'image/png' });
  const dataUrl = canvas.toDataURL('image/png');

  return { blob, file, dataUrl, usedCount: shots.length };
}
