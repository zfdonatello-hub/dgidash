import { useDgi } from '../context/DgiContext';
import type { Language } from '../lib/i18n';

const LANGUAGE_LOGOS: Record<Language, { src: string; alt: string }> = {
  fr: {
    src: '/assets/aistudio/Logofr_50aa6f4a.png',
    alt: 'République Algérienne Démocratique et Populaire — Ministère des Finances — Direction Générale des Impôts',
  },
  ar: {
    src: '/assets/aistudio/Logoar_af4a3320.png',
    alt: 'الجمهورية الجزائرية الديمقراطية الشعبية — وزارة المالية — المديرية العامة للضرائب',
  },
  en: {
    src: '/assets/aistudio/Logoen_ac2bac2d.png',
    alt: "People's Democratic Republic of Algeria — Finance Ministry — The General Tax Directorate",
  },
};

export function DgiEmblem({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <span
      className={`dgi-logo-surface inline-flex items-center justify-center rounded-lg overflow-hidden shrink-0 ${className}`}
    >
      <img
        src="/assets/aistudio/1687948605265_da87c4d8.jfif"
        alt="Direction Générale des Impôts — Algérie"
        className="w-full h-full object-cover scale-[1.04]"
      />
    </span>
  );
}

export function DgiLanguageLogo({ className = 'h-12 w-auto' }: { className?: string }) {
  const { language } = useDgi();
  const logo = LANGUAGE_LOGOS[language] || LANGUAGE_LOGOS.fr;

  return (
    <span
      className={`dgi-logo-surface inline-flex items-center justify-center rounded-lg px-2 py-1 overflow-hidden shrink-0 ${className}`}
    >
      <img
        src={logo.src}
        alt={logo.alt}
        className="h-full w-auto max-w-full object-contain"
      />
    </span>
  );
}
