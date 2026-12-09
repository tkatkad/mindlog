import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { isEnglishLang } from '../lib/i18n';
import { resolveLogoVariant } from '../lib/palettes';
import type { LogoStyleMode, SiteLanguage, ThemePaletteId } from '../types/note';

export type ActiveRoute =
  | 'home'
  | 'tags'
  | 'guide'
  | 'seo'
  | 'note'
  | 'admin'
  | 'about'
  | 'privacy'
  | 'terms'
  | 'disclaimer'
  | 'contact';

interface NavbarProps {
  siteTitle: string;
  language?: SiteLanguage;
  palette: ThemePaletteId;
  logoStyle: LogoStyleMode;
  logoSlogan: string;
  activeRoute: ActiveRoute;
  isAuthenticated: boolean;
  onNavigate: (route: ActiveRoute) => void;
  onOpenAdmin: () => void;
}

export function Navbar({
  siteTitle,
  language = 'id-ID',
  palette,
  logoStyle,
  logoSlogan,
  activeRoute,
  onNavigate,
  onOpenAdmin,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const en = isEnglishLang(language);

  const logoVariant = resolveLogoVariant(palette, logoStyle);
  const trimmedSlogan = (logoSlogan || '').trim();

  const navItems: Array<{ id: ActiveRoute; label: string }> = [
    { id: 'home', label: en ? 'Notes' : 'Catatan' },
    { id: 'tags', label: en ? 'Tags' : 'Arsip Tag' },
    { id: 'about', label: en ? 'About' : 'Tentang' },
    { id: 'contact', label: en ? 'Contact' : 'Kontak' },
  ];

  const handleNav = (id: ActiveRoute) => {
    setMobileOpen(false);
    onNavigate(id);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 ml-sticky-surface backdrop-blur-sm">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 min-h-16 py-2 flex items-center justify-between gap-8">
        {/* Zone 1: Pure-CSS Adaptive Brand Wordmark (+ optional slogan) */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          data-logo-variant={logoVariant}
          className="ml-logo text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ml-accent)] rounded-md"
        >
          <span className="ml-logo-wordmark">
            <span className="ml-logo-text">{(siteTitle || '').trim() || 'Mind Log'}</span>
          </span>
          {trimmedSlogan && (
            <span className="ml-logo-slogan">{trimmedSlogan}</span>
          )}
        </button>

        {/* Zone 2: 4 single-line navigation links */}
        <nav
          aria-label={en ? 'Primary navigation' : 'Navigasi utama'}
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          {navItems.map((item) => {
            const isActive =
              activeRoute === item.id || (item.id === 'home' && activeRoute === 'note');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ml-accent)] rounded-t ${
                  isActive
                    ? 'ml-accent-border text-slate-900 dark:text-white font-semibold'
                    : 'border-transparent hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenAdmin();
            }}
            className="hidden md:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold rounded-lg ml-cta-btn transition-colors whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ml-accent)]"
          >
            Editor Room
          </button>

          <button
            type="button"
            aria-label={
              mobileOpen
                ? en
                  ? 'Close menu'
                  : 'Tutup menu'
                : en
                ? 'Open menu'
                : 'Buka menu'
            }
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border transition-colors ml-inv-menu-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ml-inv-accent)]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t ml-inv-menu-panel px-4 py-4 space-y-1.5 shadow-lg">
          {navItems.map((item) => {
            const isActive =
              activeRoute === item.id || (item.id === 'home' && activeRoute === 'note');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors min-h-[44px] ${
                  isActive
                    ? 'ml-inv-menu-item-active font-semibold'
                    : 'ml-inv-menu-item'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 mt-1 border-t border-[var(--ml-inv-border)]">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenAdmin();
              }}
              className="w-full text-center px-4 py-2.5 rounded-lg text-sm font-semibold ml-inv-cta-btn transition-colors min-h-[44px]"
            >
              Editor Room
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
