import type { BookTheme } from '../data/storeData';

export type CoverConceptVariant =
  | 'editorial-classic'
  | 'modern-academic'
  | 'exam-focus'
  | 'artwork-blend';

export interface CoverConceptOption {
  variant: CoverConceptVariant;
  label: string;
  subtitleTag: string;
  theme: BookTheme;
  dataUrl: string;
}

interface ThemePalette {
  bgStart: string;
  bgEnd: string;
  accent: string;
  accentSoft: string;
  panel: string;
  textPrimary: string;
  textMuted: string;
}

const THEME_PALETTES: Record<BookTheme, ThemePalette> = {
  'cover-indigo': {
    bgStart: '#17153b',
    bgEnd: '#312e81',
    accent: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.18)',
    panel: '#232058',
    textPrimary: '#ffffff',
    textMuted: '#c7d2fe',
  },
  'cover-emerald': {
    bgStart: '#04392b',
    bgEnd: '#065f46',
    accent: '#34d399',
    accentSoft: 'rgba(52, 211, 153, 0.16)',
    panel: '#054c39',
    textPrimary: '#ffffff',
    textMuted: '#a7f3d0',
  },
  'cover-amber': {
    bgStart: '#451a03',
    bgEnd: '#92400e',
    accent: '#fde047',
    accentSoft: 'rgba(253, 224, 71, 0.16)',
    panel: '#692b07',
    textPrimary: '#ffffff',
    textMuted: '#fef08a',
  },
  'cover-slate': {
    bgStart: '#0f172a',
    bgEnd: '#1e293b',
    accent: '#38bdf8',
    accentSoft: 'rgba(56, 189, 248, 0.16)',
    panel: '#162235',
    textPrimary: '#ffffff',
    textMuted: '#cbd5e1',
  },
  'cover-rose': {
    bgStart: '#4c0519',
    bgEnd: '#9f1239',
    accent: '#fda4af',
    accentSoft: 'rgba(253, 164, 175, 0.16)',
    panel: '#710b27',
    textPrimary: '#ffffff',
    textMuted: '#fecdd3',
  },
};

export function recommendThemeForCategory(category: string): BookTheme {
  switch (category) {
    case 'Banking & CSP':
      return 'cover-emerald';
    case 'Online Services':
      return 'cover-amber';
    case 'Computer & Tech':
      return 'cover-slate';
    case 'Govt Exams':
    default:
      return 'cover-indigo';
  }
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        lines.push(word.slice(0, 26));
        current = '';
      }
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

function loadImageAsync(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export interface CoverRenderOptions {
  variant: CoverConceptVariant;
  title: string;
  subtitle?: string;
  category: string;
  language?: string;
  pageCount: number;
  theme: BookTheme;
  backgroundImageUrl?: string;
}

export async function renderPortraitCoverToDataUrl(opts: CoverRenderOptions): Promise<string> {
  const width = 600;
  const height = 800; // Strictly 3:4 Portrait bookstore proportion
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const palette = THEME_PALETTES[opts.theme] || THEME_PALETTES['cover-indigo'];
  const cleanTitle = (opts.title || 'Digital Study Guide').trim().slice(0, 110);
  const cleanSubtitle = (opts.subtitle || '').trim().slice(0, 120);
  const cleanCategory = (opts.category || 'Digital PDF').trim().toUpperCase();
  const cleanLanguage = (opts.language || 'English').trim();

  // Base vertical gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, palette.bgStart);
  grad.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Variant geometry & artwork background
  if (opts.variant === 'artwork-blend' && opts.backgroundImageUrl) {
    const img = await loadImageAsync(opts.backgroundImageUrl);
    if (img) {
      const scale = Math.max(width / img.width, height / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      ctx.globalAlpha = 0.28;
      ctx.drawImage(img, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
      ctx.globalAlpha = 1;

      const scrim = ctx.createLinearGradient(0, 0, 0, height);
      scrim.addColorStop(0, 'rgba(15, 23, 42, 0.72)');
      scrim.addColorStop(0.55, 'rgba(15, 23, 42, 0.86)');
      scrim.addColorStop(1, 'rgba(15, 23, 42, 0.96)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, width, height);
    }
  } else if (opts.variant === 'modern-academic') {
    // Crisp architectural grid & right color block
    ctx.fillStyle = palette.accentSoft;
    ctx.fillRect(0, 0, width, 240);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let x = 48; x < width; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 240);
      ctx.stroke();
    }
    ctx.fillStyle = palette.accent;
    ctx.fillRect(48, 236, 120, 6);
  } else if (opts.variant === 'exam-focus') {
    // Bold geometric diagonal accent
    ctx.fillStyle = palette.panel;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width, 0);
    ctx.lineTo(width, 300);
    ctx.lineTo(0, 210);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(48, 250);
    ctx.lineTo(width - 48, 320);
    ctx.stroke();
  } else {
    // Editorial classic book spine & inner plate
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(0, 0, 32, height);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(52, 44, width - 88, height - 88);
  }

  const leftPad = opts.variant === 'editorial-classic' ? 80 : 56;
  const contentWidth = width - leftPad - 56;

  // Top category bar
  ctx.fillStyle = palette.accent;
  ctx.font = '700 16px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(cleanCategory, leftPad, 96);

  // Subtle decorative horizontal rule under category
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(leftPad, 114, 72, 2);

  // Main Title
  const titleYStart = opts.variant === 'modern-academic' ? 305 : 220;
  ctx.fillStyle = palette.textPrimary;
  ctx.font = '700 44px Georgia, "Times New Roman", serif';
  const titleLines = wrapTextLines(ctx, cleanTitle, contentWidth, 5);
  let yCursor = titleYStart;
  for (const line of titleLines) {
    ctx.fillText(line, leftPad, yCursor);
    yCursor += 54;
  }

  // Optional Subtitle
  if (cleanSubtitle) {
    yCursor += 14;
    ctx.fillStyle = palette.textMuted;
    ctx.font = '500 21px system-ui, -apple-system, Segoe UI, sans-serif';
    const subLines = wrapTextLines(ctx, cleanSubtitle, contentWidth, 3);
    for (const line of subLines) {
      ctx.fillText(line, leftPad, yCursor);
      yCursor += 30;
    }
  }

  // Bottom Metadata Card
  const cardTop = height - 178;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.fillRect(leftPad, cardTop, contentWidth, 108);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(leftPad, cardTop, contentWidth, 108);

  ctx.fillStyle = palette.accent;
  ctx.font = '700 15px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('BIKRAM PDF DIGITAL EDITION', leftPad + 20, cardTop + 34);

  ctx.fillStyle = '#ffffff';
  ctx.font = '600 18px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(
    `${Math.max(1, opts.pageCount)} Pages  •  ${cleanLanguage}`,
    leftPad + 20,
    cardTop + 68
  );

  ctx.fillStyle = palette.textMuted;
  ctx.font = '500 13px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('Instant Protected Download', leftPad + 20, cardTop + 92);

  return canvas.toDataURL('image/png');
}

export async function generateCoverConceptSuite(params: {
  title: string;
  subtitle?: string;
  category: string;
  language?: string;
  pageCount: number;
  preferredTheme?: BookTheme;
  page1PreviewUrl?: string;
  customArtworkUrl?: string;
}): Promise<CoverConceptOption[]> {
  const baseTheme = params.preferredTheme || recommendThemeForCategory(params.category);
  const altThemes: BookTheme[] = (
    ['cover-indigo', 'cover-emerald', 'cover-amber', 'cover-slate', 'cover-rose'] as BookTheme[]
  ).filter((t) => t !== baseTheme);

  const specs: Array<{
    variant: CoverConceptVariant;
    label: string;
    subtitleTag: string;
    theme: BookTheme;
    bg?: string;
  }> = [
    {
      variant: 'editorial-classic',
      label: 'Editorial Classic',
      subtitleTag: 'Framed publishing cover',
      theme: baseTheme,
    },
    {
      variant: 'modern-academic',
      label: 'Modern Academic',
      subtitleTag: 'Architectural grid cover',
      theme: altThemes[0] || baseTheme,
    },
    params.customArtworkUrl || params.page1PreviewUrl
      ? {
          variant: 'artwork-blend',
          label: params.customArtworkUrl ? 'Custom Artwork Blend' : 'Page-1 Enhanced Cover',
          subtitleTag: 'Blended document preview cover',
          theme: baseTheme,
          bg: params.customArtworkUrl || params.page1PreviewUrl,
        }
      : {
          variant: 'exam-focus',
          label: 'Exam Focus Edition',
          subtitleTag: 'High-contrast diagonal layout',
          theme: altThemes[1] || baseTheme,
        },
  ];

  const results = await Promise.all(
    specs.map(async (spec) => {
      const dataUrl = await renderPortraitCoverToDataUrl({
        variant: spec.variant,
        title: params.title,
        subtitle: params.subtitle,
        category: params.category,
        language: params.language,
        pageCount: params.pageCount,
        theme: spec.theme,
        backgroundImageUrl: spec.bg,
      });
      return {
        variant: spec.variant,
        label: spec.label,
        subtitleTag: spec.subtitleTag,
        theme: spec.theme,
        dataUrl,
      };
    })
  );

  return results;
}

export async function dataUrlToPngFile(dataUrl: string, fileName: string): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], fileName.endsWith('.png') ? fileName : `${fileName}.png`, {
    type: 'image/png',
  });
}
