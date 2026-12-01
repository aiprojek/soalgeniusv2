import type { Settings } from '../types';

export type FontCategory = 'serif' | 'sans' | 'mono' | 'arabic';

export interface FontOption {
  id: string;
  label: string;
  cssFamily: string;
  category: FontCategory;
  /** Exact family query fragment for Google Fonts CSS2 API (e.g. "Tinos:ital,wght@0,400;0,700;1,400;1,700") */
  googleSpec: string;
  /** System / MS Office compatible fallback chain before generic family */
  systemFallbacks: string[];
  /** Native Microsoft Word font name used when exporting .docx */
  docxFont: string;
  /** Microsoft Office lookalike badge (if applicable) */
  microsoftEquivalent?: string;
  /** Short Indonesian description */
  description: string;
  /** Recommended usage hint */
  recommendedFor?: 'body' | 'header' | 'both' | 'arabic';
}

export const FONT_CATALOG: FontOption[] = [
  // ================= SERIF (STANDAR UJIAN & MIRIP MICROSOFT WORD) =================
  {
    id: 'Tinos',
    label: 'Tinos (Mirip Times New Roman)',
    cssFamily: 'Tinos',
    category: 'serif',
    googleSpec: 'Tinos:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Liberation Serif', 'Times New Roman', 'Times'],
    docxFont: 'Times New Roman',
    microsoftEquivalent: 'Times New Roman',
    description: 'Padanan metrik persis Times New Roman dari Google Fonts. Standar resmi naskah ujian nasional.',
    recommendedFor: 'both',
  },
  {
    id: 'Liberation Serif',
    label: 'Liberation Serif (Klasik / Times New Roman)',
    cssFamily: 'Tinos',
    category: 'serif',
    googleSpec: 'Tinos:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Liberation Serif', 'Times New Roman', 'Times'],
    docxFont: 'Times New Roman',
    microsoftEquivalent: 'Times New Roman',
    description: 'Font klasik bawaan ujian dengan dukungan rendering web Tinos dan Times New Roman.',
    recommendedFor: 'both',
  },
  {
    id: 'Caladea',
    label: 'Caladea (Mirip Cambria)',
    cssFamily: 'Caladea',
    category: 'serif',
    googleSpec: 'Caladea:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Cambria', 'Georgia'],
    docxFont: 'Cambria',
    microsoftEquivalent: 'Cambria',
    description: 'Padanan metrik Cambria MS Office. Sangat nyaman untuk soal matematika, sains, dan bacaan panjang.',
    recommendedFor: 'both',
  },
  {
    id: 'Gelasio',
    label: 'Gelasio (Mirip Georgia)',
    cssFamily: 'Gelasio',
    category: 'serif',
    googleSpec: 'Gelasio:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Georgia', 'Times New Roman'],
    docxFont: 'Georgia',
    microsoftEquivalent: 'Georgia',
    description: 'Padanan metrik Georgia. Huruf serif berkarakter hangat dan sangat jelas terbaca saat dicetak.',
    recommendedFor: 'both',
  },
  {
    id: 'EB Garamond',
    label: 'EB Garamond (Mirip Garamond)',
    cssFamily: 'EB Garamond',
    category: 'serif',
    googleSpec: 'EB+Garamond:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Garamond', 'Times New Roman'],
    docxFont: 'Garamond',
    microsoftEquivalent: 'Garamond',
    description: 'Serif klasik elegan bergaya literatur & humaniora, hemat ruang namun berwibawa.',
    recommendedFor: 'both',
  },
  {
    id: 'Merriweather',
    label: 'Merriweather (Serif Tegas Cetak)',
    cssFamily: 'Merriweather',
    category: 'serif',
    googleSpec: 'Merriweather:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Georgia', 'Times New Roman'],
    docxFont: 'Georgia',
    description: 'Serif modern dengan guratan agak tebal sehingga tetap tajam pada hasil fotokopi.',
    recommendedFor: 'both',
  },
  {
    id: 'PT Serif',
    label: 'PT Serif (Serif Akademik Bersih)',
    cssFamily: 'PT Serif',
    category: 'serif',
    googleSpec: 'PT+Serif:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Times New Roman', 'Georgia'],
    docxFont: 'Times New Roman',
    description: 'Tipografi serif seimbang untuk naskah soal IPS, Bahasa, maupun dokumen formal.',
    recommendedFor: 'both',
  },
  {
    id: 'Cinzel',
    label: 'Cinzel (Serif Kapital Berwibawa — Kop)',
    cssFamily: 'Cinzel',
    category: 'serif',
    googleSpec: 'Cinzel:wght@400;700',
    systemFallbacks: ['Trajan Pro', 'Times New Roman'],
    docxFont: 'Times New Roman',
    description: 'Huruf serif klasik bergaya prasasti resmi, sangat cocok khusus untuk Kop Surat lembaga & yayasan.',
    recommendedFor: 'header',
  },
  {
    id: 'Playfair Display',
    label: 'Playfair Display (Serif Elegan — Kop)',
    cssFamily: 'Playfair Display',
    category: 'serif',
    googleSpec: 'Playfair+Display:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Georgia', 'Times New Roman'],
    docxFont: 'Georgia',
    description: 'Serif berkarakter tegas dan elegan untuk tajuk Kop Surat sekolah maupun asesmen resmi.',
    recommendedFor: 'header',
  },

  // ================= SANS-SERIF (MODERN & MIRIP MICROSOFT OFFICE) =================
  {
    id: 'Arimo',
    label: 'Arimo (Mirip Arial)',
    cssFamily: 'Arimo',
    category: 'sans',
    googleSpec: 'Arimo:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Liberation Sans', 'Arial', 'Helvetica'],
    docxFont: 'Arial',
    microsoftEquivalent: 'Arial',
    description: 'Padanan metrik persis Arial MS Office. Bersih, netral, dan tegas untuk kop maupun soal.',
    recommendedFor: 'both',
  },
  {
    id: 'Liberation Sans',
    label: 'Liberation Sans (Standar / Arial)',
    cssFamily: 'Arimo',
    category: 'sans',
    googleSpec: 'Arimo:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Liberation Sans', 'Arial', 'Helvetica'],
    docxFont: 'Arial',
    microsoftEquivalent: 'Arial',
    description: 'Sans-serif standar aplikasi dengan kompatibilitas metrik Arimo & Arial.',
    recommendedFor: 'both',
  },
  {
    id: 'Carlito',
    label: 'Carlito (Mirip Calibri)',
    cssFamily: 'Carlito',
    category: 'sans',
    googleSpec: 'Carlito:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Calibri', 'Segoe UI', 'Arial'],
    docxFont: 'Calibri',
    microsoftEquivalent: 'Calibri',
    description: 'Padanan metrik Calibri standar Microsoft Word modern. Ramping, rapi, dan hemat baris.',
    recommendedFor: 'both',
  },
  {
    id: 'Plus Jakarta Sans',
    label: 'Plus Jakarta Sans (Modern Kurikulum Merdeka)',
    cssFamily: 'Plus Jakarta Sans',
    category: 'sans',
    googleSpec: 'Plus+Jakarta+Sans:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Segoe UI', 'Calibri', 'Arial'],
    docxFont: 'Calibri',
    description: 'Font modern berdesain geometris rapi, sangat serasi untuk Kop Surat & Asesmen Kurikulum Merdeka.',
    recommendedFor: 'both',
  },
  {
    id: 'Inter',
    label: 'Inter (Mirip Segoe UI / Tajam)',
    cssFamily: 'Inter',
    category: 'sans',
    googleSpec: 'Inter:wght@400;600;700',
    systemFallbacks: ['Segoe UI', 'Arial', 'Helvetica'],
    docxFont: 'Calibri',
    microsoftEquivalent: 'Segoe UI',
    description: 'Sans-serif presisi tinggi dengan keterbacaan angka dan tanda baca sangat baik.',
    recommendedFor: 'both',
  },
  {
    id: 'Open Sans',
    label: 'Open Sans (Mirip Verdana / Humanis)',
    cssFamily: 'Open Sans',
    category: 'sans',
    googleSpec: 'Open+Sans:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Segoe UI', 'Verdana', 'Arial'],
    docxFont: 'Arial',
    microsoftEquivalent: 'Verdana / Segoe UI',
    description: 'Sans-serif ramah mata dengan ruang antar huruf lega untuk siswa SD/SMP.',
    recommendedFor: 'both',
  },
  {
    id: 'Roboto',
    label: 'Roboto (Bersih & Universal)',
    cssFamily: 'Roboto',
    category: 'sans',
    googleSpec: 'Roboto:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Arial', 'Helvetica'],
    docxFont: 'Arial',
    description: 'Font sans-serif populer yang konsisten di layar maupun hasil cetak PDF.',
    recommendedFor: 'both',
  },
  {
    id: 'Lato',
    label: 'Lato (Profesional Hangat)',
    cssFamily: 'Lato',
    category: 'sans',
    googleSpec: 'Lato:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Calibri', 'Arial'],
    docxFont: 'Calibri',
    description: 'Sans-serif semi-bulat yang memberi kesan formal namun tetap bersahabat.',
    recommendedFor: 'both',
  },
  {
    id: 'Montserrat',
    label: 'Montserrat (Tegas & Geometris — Kop)',
    cssFamily: 'Montserrat',
    category: 'sans',
    googleSpec: 'Montserrat:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Century Gothic', 'Arial'],
    docxFont: 'Arial',
    microsoftEquivalent: 'Century Gothic',
    description: 'Huruf geometris tebal dan gagah, sangat menonjol untuk Kop Surat instansi & sekolah.',
    recommendedFor: 'header',
  },

  // ================= MONOSPACE (MIRIP COURIER NEW / INFORMATIKA) =================
  {
    id: 'Cousine',
    label: 'Cousine (Mirip Courier New / Kode)',
    cssFamily: 'Cousine',
    category: 'mono',
    googleSpec: 'Cousine:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Courier New', 'Consolas'],
    docxFont: 'Courier New',
    microsoftEquivalent: 'Courier New',
    description: 'Padanan metrik Courier New. Ideal untuk ujian Informatika, TIK, atau soal berkolom kode tetap.',
    recommendedFor: 'both',
  },

  // ================= ARABIC GOOGLE FONTS (MADRASAH & BAHASA ARAB) =================
  {
    id: 'Amiri',
    label: 'Amiri (Naskh Klasik Kitab & Kemenag)',
    cssFamily: 'Amiri',
    category: 'arabic',
    googleSpec: 'Amiri:ital,wght@0,400;0,700;1,400;1,700',
    systemFallbacks: ['Traditional Arabic', 'Scheherazade New'],
    docxFont: 'Amiri',
    description: 'Font Arab Naskh klasik otentik standar kitab cetak & madrasah dengan harakat proporsional.',
    recommendedFor: 'arabic',
  },
  {
    id: 'Amiri Quran',
    label: 'Amiri Quran (Kaligrafi Mushaf & Ayat)',
    cssFamily: 'Amiri Quran',
    category: 'arabic',
    googleSpec: 'Amiri+Quran:wght@400',
    systemFallbacks: ['Amiri', 'Traditional Arabic'],
    docxFont: 'Amiri',
    description: 'Dirancang khusus untuk penulisan ayat Al-Qur\'an, tajwid, Basmalah, dan naskah keagamaan.',
    recommendedFor: 'arabic',
  },
  {
    id: 'Scheherazade New',
    label: 'Scheherazade New (Naskh Harakat Jelas)',
    cssFamily: 'Scheherazade New',
    category: 'arabic',
    googleSpec: 'Scheherazade+New:wght@400;700',
    systemFallbacks: ['Traditional Arabic', 'Amiri'],
    docxFont: 'Scheherazade New',
    description: 'Naskh SIL dengan jarak harakat sangat jelas dan tidak saling bertabrakan. Favorit soal Bahasa Arab.',
    recommendedFor: 'arabic',
  },
  {
    id: 'Noto Naskh Arabic',
    label: 'Noto Naskh Arabic (Naskh Modern Rapi)',
    cssFamily: 'Noto Naskh Arabic',
    category: 'arabic',
    googleSpec: 'Noto+Naskh+Arabic:wght@400;700',
    systemFallbacks: ['Traditional Arabic', 'Amiri'],
    docxFont: 'Noto Naskh Arabic',
    description: 'Naskh modern standar Google dengan ketebalan seimbang untuk bacaan panjang maupun pilihan ganda.',
    recommendedFor: 'arabic',
  },
  {
    id: 'Noto Kufi Arabic',
    label: 'Noto Kufi Arabic (Kufi Modern — Kop & Judul)',
    cssFamily: 'Noto Kufi Arabic',
    category: 'arabic',
    googleSpec: 'Noto+Kufi+Arabic:wght@400;700',
    systemFallbacks: ['Tahoma', 'Arial'],
    docxFont: 'Noto Kufi Arabic',
    description: 'Gaya Kufi geometris rapi dan tegas. Sangat cocok untuk Kop Surat Madrasah atau judul bagian Arab.',
    recommendedFor: 'arabic',
  },
  {
    id: 'Cairo',
    label: 'Cairo (Arab Modern Sans-Serif)',
    cssFamily: 'Cairo',
    category: 'arabic',
    googleSpec: 'Cairo:wght@400;700',
    systemFallbacks: ['Segoe UI', 'Tahoma', 'Arial'],
    docxFont: 'Cairo',
    description: 'Font Arab kontemporer yang serasi disandingkan dengan tulisan Latin modern dalam naskah bilingual.',
    recommendedFor: 'arabic',
  },
  {
    id: 'Tajawal',
    label: 'Tajawal (Arab Bersih & Ringan)',
    cssFamily: 'Tajawal',
    category: 'arabic',
    googleSpec: 'Tajawal:wght@400;700',
    systemFallbacks: ['Tahoma', 'Arial'],
    docxFont: 'Tajawal',
    description: 'Sans-serif Arab yang bersih, ringkas, dan hemat tempat untuk pilihan ganda maupun tabel.',
    recommendedFor: 'arabic',
  },
  {
    id: 'Reem Kufi',
    label: 'Reem Kufi (Kaligrafi Kufi Artistik — Kop)',
    cssFamily: 'Reem Kufi',
    category: 'arabic',
    googleSpec: 'Reem+Kufi:wght@400;700',
    systemFallbacks: ['Noto Kufi Arabic', 'Amiri'],
    docxFont: 'Reem Kufi',
    description: 'Gaya Kufi Fathimi yang anggun untuk Basmalah, Hamdalah, atau Kop Surat Madrasah/Pesantren.',
    recommendedFor: 'arabic',
  },
  {
    id: 'Lateef',
    label: 'Lateef (Naskh Ringan — Siswa MI/SD)',
    cssFamily: 'Lateef',
    category: 'arabic',
    googleSpec: 'Lateef:wght@400;700',
    systemFallbacks: ['Scheherazade New', 'Amiri'],
    docxFont: 'Lateef',
    description: 'Gaya Naskh sederhana dengan lengkungan terbuka agar mudah dibaca oleh siswa pemula/MI.',
    recommendedFor: 'arabic',
  },
  {
    id: 'Harmattan',
    label: 'Harmattan (Naskh Tebal Ramah Cetak)',
    cssFamily: 'Harmattan',
    category: 'arabic',
    googleSpec: 'Harmattan:wght@400;700',
    systemFallbacks: ['Scheherazade New', 'Amiri'],
    docxFont: 'Harmattan',
    description: 'Naskh bersudut lebar dan tegas sehingga huruf & titik tetap jelas meski difotokopi berkali-kali.',
    recommendedFor: 'arabic',
  },
  {
    id: 'Readex Pro',
    label: 'Readex Pro (Arab Geometris Presisi)',
    cssFamily: 'Readex Pro',
    category: 'arabic',
    googleSpec: 'Readex+Pro:wght@400;700',
    systemFallbacks: ['Cairo', 'Tahoma'],
    docxFont: 'Readex Pro',
    description: 'Tipografi Arab modern dengan proporsi tinggi karakter konsisten untuk teks dwibahasa.',
    recommendedFor: 'arabic',
  },
  {
    id: 'Aref Ruqaa',
    label: 'Aref Ruqaa (Tulisan Tangan Ruq\'ah)',
    cssFamily: 'Aref Ruqaa',
    category: 'arabic',
    googleSpec: 'Aref+Ruqaa:wght@400;700',
    systemFallbacks: ['Amiri', 'Traditional Arabic'],
    docxFont: 'Aref Ruqaa',
    description: 'Kaligrafi khat Ruq\'ah yang indah untuk judul, Basmalah, Hamdalah, atau soal seni kaligrafi.',
    recommendedFor: 'arabic',
  },
];

const LEGACY_FONT_ALIASES: Record<string, string> = {
  'Areef Ruqaa': 'Aref Ruqaa',
};

export const normalizeFontId = (fontId?: string): string => {
  if (!fontId || !fontId.trim()) return 'Tinos';
  const trimmed = fontId.trim();
  if (LEGACY_FONT_ALIASES[trimmed]) return LEGACY_FONT_ALIASES[trimmed];
  return trimmed;
};

export const getFontOption = (fontId?: string): FontOption => {
  const normalized = normalizeFontId(fontId);
  return (
    FONT_CATALOG.find((f) => f.id === normalized) ||
    FONT_CATALOG.find((f) => f.id.toLowerCase() === normalized.toLowerCase()) ||
    FONT_CATALOG[0]
  );
};

export const getLatinFontOptions = (): FontOption[] =>
  FONT_CATALOG.filter((f) => f.category !== 'arabic');

export const getSerifFontOptions = (): FontOption[] =>
  FONT_CATALOG.filter((f) => f.category === 'serif');

export const getSansFontOptions = (): FontOption[] =>
  FONT_CATALOG.filter((f) => f.category === 'sans');

export const getMonoFontOptions = (): FontOption[] =>
  FONT_CATALOG.filter((f) => f.category === 'mono');

export const getArabicFontOptions = (): FontOption[] =>
  FONT_CATALOG.filter((f) => f.category === 'arabic');

export const getEffectiveHeaderFontId = (
  settings?: Pick<Settings, 'fontFamily' | 'headerFontFamily'>
): string => {
  if (!settings?.headerFontFamily || settings.headerFontFamily === 'inherit') {
    return normalizeFontId(settings?.fontFamily || 'Liberation Serif');
  }
  return normalizeFontId(settings.headerFontFamily);
};

export const getEffectiveArabicFontId = (
  settings?: Pick<Settings, 'fontFamily' | 'arabicFontFamily'>
): string => {
  if (settings?.arabicFontFamily && settings.arabicFontFamily !== 'inherit') {
    return normalizeFontId(settings.arabicFontFamily);
  }
  const bodyOption = getFontOption(settings?.fontFamily);
  if (bodyOption.category === 'arabic') {
    return bodyOption.id;
  }
  return 'Amiri';
};

export const getCssFontStack = (fontId?: string, arabicFallbackFontId?: string): string => {
  const opt = getFontOption(fontId);
  const generic =
    opt.category === 'sans'
      ? 'sans-serif'
      : opt.category === 'mono'
      ? 'monospace'
      : 'serif';

  const parts: string[] = [`"${opt.cssFamily}"`, ...opt.systemFallbacks.map((fb) => `"${fb}"`)];

  // For Latin body/header fonts, append the chosen Arabic Google font before the generic fallback
  // so inline Arabic words/ayat seamlessly inherit the selected Arabic typography.
  if (opt.category !== 'arabic' && arabicFallbackFontId) {
    const arOpt = getFontOption(arabicFallbackFontId);
    parts.push(`"${arOpt.cssFamily}"`);
    for (const arFb of arOpt.systemFallbacks) {
      if (!parts.includes(`"${arFb}"`)) {
        parts.push(`"${arFb}"`);
      }
    }
  }

  parts.push(generic);
  return Array.from(new Set(parts)).join(', ');
};

export const getDocxFontName = (fontId?: string): string => {
  return getFontOption(fontId).docxFont;
};

export const buildGoogleFontsUrl = (fontIds: (string | undefined)[]): string => {
  const specs = new Set<string>();
  for (const rawId of fontIds) {
    if (!rawId || rawId === 'inherit') continue;
    const opt = getFontOption(rawId);
    if (opt?.googleSpec) {
      specs.add(opt.googleSpec);
    }
  }
  if (specs.size === 0) {
    specs.add(FONT_CATALOG[0].googleSpec);
  }
  const familyParams = Array.from(specs)
    .map((spec) => `family=${spec}`)
    .join('&');
  return `https://fonts.googleapis.com/css2?${familyParams}&display=swap`;
};

export const ensureDocumentFontsLoaded = (
  fontIds: (string | undefined)[],
  linkId: string = 'sg-dynamic-fonts'
): void => {
  if (typeof document === 'undefined') return;
  const href = buildGoogleFontsUrl(fontIds);
  let linkEl = document.getElementById(linkId) as HTMLLinkElement | null;
  if (linkEl) {
    if (linkEl.href !== href) {
      linkEl.href = href;
    }
    return;
  }
  linkEl = document.createElement('link');
  linkEl.id = linkId;
  linkEl.rel = 'stylesheet';
  linkEl.href = href;
  document.head.appendChild(linkEl);
};
