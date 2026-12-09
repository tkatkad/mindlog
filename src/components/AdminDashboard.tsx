import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bot,
  Check,
  Copy,
  Edit3,
  FileCheck2,
  FileText,
  Globe,
  Languages,
  LayoutTemplate,
  Lock,
  LogOut,
  Moon,
  Palette,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  buildWaMeUrl,
  clearRuntimeConfigOverride,
  exportConfigJsContent,
  formatFooterCopyright,
  saveRuntimeConfigOverride,
} from '../lib/config';
import { hashAdminPassphrase } from '../lib/crypto';
import { isEnglishLang, resolveLocalizedBoilerplate } from '../lib/i18n';
import {
  LOGO_STYLE_OPTIONS,
  THEME_PALETTES,
  applyPaletteToDocument,
  applyThemeBackgroundMode,
  resolveLogoVariant,
} from '../lib/palettes';
import type { StorageAdapter } from '../lib/storage/adapter';
import type {
  AdminSession,
  DevLogConfig,
  LogoStyleMode,
  Note,
  SiteLanguage,
  ThemeBackgroundMode,
  ThemePaletteId,
  VaultStats,
} from '../types/note';
import { AdSenseComplianceTab } from './AdSenseComplianceTab';
import type { LegalPageId } from './LegalPagesView';
import { NoteEditor } from './NoteEditor';

interface AdminDashboardProps {
  config: DevLogConfig;
  session: AdminSession;
  notes: Note[];
  storage: StorageAdapter;
  isDark: boolean;
  initialEditNote?: Note | null;
  onNotesChanged: () => Promise<void>;
  onConfigChanged: (next: DevLogConfig) => void;
  onThemeModeChanged: (mode: ThemeBackgroundMode) => void;
  onOpenNotePublic: (slug: string) => void;
  onOpenLegalPage: (page: LegalPageId) => void;
  onLogout: () => void;
}

type AdminTab = 'notes' | 'editor' | 'stats' | 'adsense' | 'settings';

export function AdminDashboard({
  config,
  session,
  notes,
  storage,
  isDark,
  initialEditNote,
  onNotesChanged,
  onConfigChanged,
  onThemeModeChanged,
  onOpenNotePublic,
  onOpenLegalPage,
  onLogout,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>(initialEditNote ? 'editor' : 'notes');
  const [editingNote, setEditingNote] = useState<Note | null>(initialEditNote || null);
  const [stats, setStats] = useState<VaultStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Settings form state
  const [cfgDraft, setCfgDraft] = useState<DevLogConfig>(config);
  const [newAdminPass, setNewAdminPass] = useState('');
  const [copiedConfig, setCopiedConfig] = useState(false);
  const [syncingSeo, setSyncingSeo] = useState(false);
  const [activeSettingsSection, setActiveSettingsSection] = useState<string>('cfg-palette');

  const en = isEnglishLang(config.site.language);

  const settingsShortcuts = [
    {
      id: 'cfg-palette',
      label: en ? '1. Color Palettes' : '1. Palet Warna',
      icon: Palette,
    },
    {
      id: 'cfg-language-storage',
      label: en ? '2. Language & Mode' : '2. Bahasa & Mode',
      icon: Languages,
    },
    {
      id: 'cfg-brand-logo',
      label: en ? '3. Brand & Logo' : '3. Brand & Logo',
      icon: Sparkles,
    },
    {
      id: 'cfg-hero-footer',
      label: en ? '4. Hero & Footer' : '4. Hero & Footer',
      icon: LayoutTemplate,
    },
    {
      id: 'cfg-backend-security',
      label: en ? '5. Repo & Security' : '5. Repo & Password',
      icon: Lock,
    },
    {
      id: 'cfg-export',
      label: en ? '6. Export config.js' : '6. Salin config.js',
      icon: Copy,
    },
  ];

  const jumpToSettingsSection = (sectionId: string) => {
    setActiveSettingsSection(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const renderSettingsShortcutBar = (position: 'top' | 'bottom') => (
    <nav
      id={position === 'top' ? 'cfg-settings-top' : 'cfg-settings-bottom'}
      aria-label={
        position === 'top'
          ? en
            ? 'Config sections shortcut (top)'
            : 'Menu shortcut bagian config (atas)'
          : en
          ? 'Config sections shortcut (bottom)'
          : 'Menu shortcut bagian config (bawah)'
      }
      className="scroll-mt-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5"
    >
      <div className="flex items-center gap-2 shrink-0">
        <Settings className="w-3.5 h-3.5 ml-accent-text" />
        <span className="text-xs font-display font-bold text-slate-800 dark:text-slate-100">
          {position === 'top'
            ? en
              ? 'Quick Jump to Config:'
              : 'Shortcut Bagian Config:'
            : en
            ? 'Jump Back to Section:'
            : 'Kembali ke Bagian Config:'}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {settingsShortcuts.map((item) => {
          const Icon = item.icon;
          const isCurrent = activeSettingsSection === item.id;
          return (
            <button
              key={`${position}-${item.id}`}
              type="button"
              onClick={() => jumpToSettingsSection(item.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                isCurrent
                  ? 'ml-accent-border ml-accent-soft-bg text-slate-900 dark:text-white font-semibold'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 ml-accent-text shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}

        {position === 'top' ? (
          <button
            type="button"
            onClick={() => jumpToSettingsSection('cfg-settings-bottom')}
            title={en ? 'Scroll to bottom' : 'Lompat ke bagian paling bawah'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            <span>{en ? 'Bottom' : 'Bawah'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => jumpToSettingsSection('cfg-settings-top')}
            title={en ? 'Scroll to top' : 'Kembali ke bagian paling atas'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>{en ? 'Top' : 'Atas'}</span>
          </button>
        )}
      </div>
    </nav>
  );

  useEffect(() => {
    setCfgDraft((prev) => ({
      ...prev,
      site: config.site,
      adsense: config.adsense,
    }));
  }, [config.site, config.adsense]);

  useEffect(() => {
    if (initialEditNote) {
      setEditingNote(initialEditNote);
      setTab('editor');
    }
  }, [initialEditNote]);

  const loadStats = async () => {
    setLoadingStats(true);
    try {
      const data = await storage.getStats(notes);
      setStats(data);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : en
          ? 'Failed to load statistics.'
          : 'Gagal memuat statistik.'
      );
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    if (tab === 'stats') {
      loadStats();
    }
  }, [tab]);

  const handleLiveSiteAppearance = (patch: Partial<DevLogConfig['site']>) => {
    const updatedSite = {
      ...cfgDraft.site,
      ...patch,
    };
    setCfgDraft((prev) => ({
      ...prev,
      site: updatedSite,
    }));
    const saved = saveRuntimeConfigOverride({ site: updatedSite });
    onConfigChanged(saved);
  };

  const handleChangeLanguage = (nextLang: SiteLanguage) => {
    const swapped = resolveLocalizedBoilerplate(cfgDraft, nextLang);
    const updatedSite: DevLogConfig['site'] = {
      ...cfgDraft.site,
      language: nextLang,
      description: swapped.description,
    };
    const updatedAdsense: DevLogConfig['adsense'] = {
      ...cfgDraft.adsense,
      aboutBio: swapped.aboutBio,
      contactNote: swapped.contactNote,
      location: swapped.location,
    };

    setCfgDraft((prev) => ({
      ...prev,
      site: updatedSite,
      adsense: updatedAdsense,
    }));

    const saved = saveRuntimeConfigOverride({
      site: updatedSite,
      adsense: updatedAdsense,
    });
    onConfigChanged(saved);

    setStatusMessage(
      nextLang === 'en-US'
        ? 'Site language switched to English (en-US). HTML lang, hreflang="en", og:locale, JSON-LD inLanguage, navigation, and AdSense legal pages are updated live.'
        : 'Bahasa website diatur ke Bahasa Indonesia (id-ID). Tag HTML lang, hreflang="id", og:locale, JSON-LD inLanguage, navigasi, dan halaman syarat AdSense langsung diperbarui.'
    );
  };

  const handleSelectPalette = (paletteId: ThemePaletteId, nextBgMode?: ThemeBackgroundMode) => {
    const resolvedBgMode: ThemeBackgroundMode =
      nextBgMode ?? (isDark ? 'dark' : 'light');

    applyPaletteToDocument(paletteId);
    applyThemeBackgroundMode(resolvedBgMode, true);
    onThemeModeChanged(resolvedBgMode);

    handleLiveSiteAppearance({
      palette: paletteId,
      paletteMode: resolvedBgMode,
    });

    const paletteName = THEME_PALETTES.find((p) => p.id === paletteId)?.name ?? paletteId;
    const bgLabel = resolvedBgMode === 'light'
      ? en
        ? 'Light Background'
        : 'Dasar Putih (Terang)'
      : en
      ? 'Dark Background'
      : 'Dasar Gelap (Dark)';
    setStatusMessage(
      en
        ? `Palette "${paletteName}" (${bgLabel}) applied live.`
        : `Palet "${paletteName}" dengan ${bgLabel} langsung diterapkan.`
    );
  };

  const handleDeleteNote = async (note: Note) => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await storage.deleteNote(note.slug);
      await onNotesChanged();
      setStatusMessage(
        en ? `Note "${note.title}" deleted.` : `Catatan "${note.title}" berhasil dihapus.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : en
          ? 'Failed to delete note.'
          : 'Gagal menghapus catatan.'
      );
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    let nextAdminHash = cfgDraft.admin.passwordHash;
    if (newAdminPass.trim()) {
      if (newAdminPass.trim().length < 8) {
        setErrorMessage(
          en
            ? 'New Editor Room password must be at least 8 characters.'
            : 'Password Editor Room baru minimal 8 karakter.'
        );
        return;
      }
      nextAdminHash = await hashAdminPassphrase(newAdminPass.trim());
      window.localStorage.setItem('devlog_local_admin_hash', nextAdminHash);
    }

    const prevWa = config.site.footerWhatsapp.trim();
    const nextWa = cfgDraft.site.footerWhatsapp.trim();
    const shouldSyncPhone =
      !cfgDraft.adsense.contactPhone.trim() || cfgDraft.adsense.contactPhone.trim() === prevWa;

    const updated = saveRuntimeConfigOverride({
      ...cfgDraft,
      adsense: shouldSyncPhone
        ? { ...cfgDraft.adsense, contactPhone: nextWa }
        : cfgDraft.adsense,
      admin: { passwordHash: nextAdminHash },
    });
    applyPaletteToDocument(updated.site.palette);
    applyThemeBackgroundMode(updated.site.paletteMode, true);
    onThemeModeChanged(updated.site.paletteMode);
    onConfigChanged(updated);
    setNewAdminPass('');
    setStatusMessage(
      en
        ? 'Settings saved in this browser. Copy the config.js snippet below to deploy permanently.'
        : 'Pengaturan berhasil disimpan di browser ini. Untuk menyimpannya permanen ke repo, salin cuplikan config.js di bawah.'
    );
  };

  const handleSyncSeoToGitHub = async () => {
    setSyncingSeo(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await storage.syncSeoFilesToGitHub(notes);
      setStatusMessage(
        en
          ? 'public/sitemap.xml and public/robots.txt committed to GitHub.'
          : 'File public/sitemap.xml dan public/robots.txt berhasil di-commit ke GitHub.'
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : en
          ? 'Failed to sync SEO files to GitHub.'
          : 'Gagal sinkronisasi SEO ke GitHub.'
      );
    } finally {
      setSyncingSeo(false);
    }
  };

  const handleCopyConfigJs = async () => {
    const code = exportConfigJsContent(cfgDraft);
    await navigator.clipboard.writeText(code);
    setCopiedConfig(true);
    setTimeout(() => setCopiedConfig(false), 2000);
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* Workspace Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Editor Room · {storage.getActiveBackendLabel()}
            {session.githubUser ? ` · @${session.githubUser}` : ''}
          </p>
          <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
            {en
              ? `Editorial Workspace & Settings — ${config.site.title}`
              : `Ruang Editorial & Pengaturan ${config.site.title}`}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setEditingNote(null);
              setTab('editor');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg ml-cta-btn transition-opacity min-h-[40px]"
          >
            <Plus className="w-4 h-4" />
            <span>{en ? 'New Note' : 'Catatan Baru'}</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
          >
            <LogOut className="w-4 h-4" />
            <span>{en ? 'Sign Out' : 'Keluar'}</span>
          </button>
        </div>
      </div>

      {/* Workspace Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mb-6 w-fit">
        {[
          {
            id: 'notes' as const,
            label: en ? `Notes (${notes.length})` : `Daftar Catatan (${notes.length})`,
            icon: FileText,
          },
          {
            id: 'editor' as const,
            label: editingNote ? (en ? 'Edit Note' : 'Edit Catatan') : en ? 'Compose' : 'Editor Tulis',
            icon: Edit3,
          },
          {
            id: 'stats' as const,
            label: en ? 'Stats & Crawlers' : 'Statistik & Crawler',
            icon: BarChart3,
          },
          { id: 'adsense' as const, label: 'AdSense & Legal', icon: FileCheck2 },
          {
            id: 'settings' as const,
            label: en ? 'Appearance & Config' : 'Tampilan & Config',
            icon: Settings,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {statusMessage && (
        <div className="mb-6 px-4 py-3 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-xs font-medium text-emerald-800 dark:text-emerald-300">
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mb-6 px-4 py-3 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-xs font-medium text-red-800 dark:text-red-300"
        >
          {errorMessage}
        </div>
      )}

      {/* TAB 1: NOTES TABLE */}
      {tab === 'notes' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 overflow-hidden">
          {notes.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {en ? 'No notes saved yet.' : 'Belum ada catatan tersimpan.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingNote(null);
                  setTab('editor');
                }}
                className="mt-4 px-4 py-2 text-xs font-semibold rounded-lg ml-cta-btn"
              >
                {en ? 'Create First Note' : 'Buat Catatan Pertama'}
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900">
                    <th className="py-3 px-4">{en ? 'Title & Slug' : 'Judul & Slug'}</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">{en ? 'Encryption' : 'Enkripsi'}</th>
                    <th className="py-3 px-4">{en ? 'Updated' : 'Diperbarui'}</th>
                    <th className="py-3 px-4 text-right">{en ? 'Actions' : 'Aksi'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {notes.map((n) => (
                    <tr key={n.slug} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => onOpenNotePublic(n.slug)}
                          className="font-display font-semibold text-slate-900 dark:text-slate-100 hover:text-[var(--ml-accent-text)] text-left block"
                        >
                          {n.title}
                        </button>
                        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          /{n.slug}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                        <span
                          className={`font-semibold ${
                            n.status === 'published'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {n.status === 'published' ? 'Published' : 'Draft'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs tabular-nums">
                        {n.hasLockedBlocks ? (
                          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                            <Lock className="w-3.5 h-3.5" />
                            <span>
                              {n.lockedCount} {en ? 'blocks' : 'blok'}
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-400">{en ? 'Fully public' : 'Publik penuh'}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {new Date(n.updatedAt).toLocaleDateString(en ? 'en-US' : 'id-ID')}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNote(n);
                              setTab('editor');
                            }}
                            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title={en ? 'Edit note' : 'Edit catatan'}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNote(n)}
                            className="p-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                            title={en ? 'Delete note' : 'Hapus catatan'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: EDITORIAL GUI */}
      {tab === 'editor' && (
        <NoteEditor
          initialNote={editingNote}
          defaultAuthor={config.site.author}
          storage={storage}
          onSaveSuccess={async (saved) => {
            await onNotesChanged();
            setEditingNote(saved);
            setStatusMessage(`Catatan "${saved.title}" berhasil disimpan.`);
            setTab('notes');
          }}
          onCancel={() => {
            setEditingNote(null);
            setTab('notes');
          }}
        />
      )}

      {/* TAB 3: VIEWER & CRAWLER STATS */}
      {tab === 'stats' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {config.storageMode === 'd1' && config.d1.workerUrl
                ? 'Menampilkan data kunjungan langsung dari database Cloudflare D1.'
                : 'Mode A (GitHub Repo Only) mencatat pratinjau kunjungan sesi lokal. Aktifkan Mode B (Cloudflare D1) untuk log Googlebot/Bingbot terpusat.'}
            </p>
            <button
              type="button"
              onClick={loadStats}
              disabled={loadingStats}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingStats ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Total Tampilan</span>
                <BarChart3 className="w-4 h-4" />
              </div>
              <p className="mt-2 text-2xl font-display font-bold text-slate-900 dark:text-white tabular-nums">
                {stats?.totalViews ?? 0}
              </p>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Pengunjung Manusia</span>
                <Users className="w-4 h-4 ml-accent-text" />
              </div>
              <p className="mt-2 text-2xl font-display font-bold text-slate-900 dark:text-white tabular-nums">
                {stats?.humanViews ?? 0}
              </p>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Kunjungan Crawler / Bot</span>
                <Bot className="w-4 h-4 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-display font-bold text-slate-900 dark:text-white tabular-nums">
                {stats?.botViews ?? 0}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-5">
              <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white mb-4">
                Deteksi Bot &amp; Search Engine Crawler
              </h3>
              {!stats || stats.crawlers.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Belum ada kunjungan crawler yang tercatat. Saat Googlebot/Bingbot mengakses Worker D1 Anda, daftar akan muncul di sini.
                </p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2 text-left">Crawler</th>
                      <th className="py-2 text-right">Hit</th>
                      <th className="py-2 text-right">Terakhir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                    {stats.crawlers.map((c) => (
                      <tr key={c.botName}>
                        <td className="py-2.5 font-medium text-slate-900 dark:text-slate-100">
                          {c.botName}
                        </td>
                        <td className="py-2.5 text-right">{c.count}</td>
                        <td className="py-2.5 text-right text-slate-500">
                          {new Date(c.lastSeen).toLocaleDateString('id-ID')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-5">
              <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white mb-4">
                Catatan Paling Banyak Dibaca
              </h3>
              {!stats || stats.topNotes.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Belum ada log pembacaan catatan. Buka salah satu catatan untuk mulai merekam statistik.
                </p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2 text-left">Catatan</th>
                      <th className="py-2 text-right">Manusia</th>
                      <th className="py-2 text-right">Bot</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                    {stats.topNotes.map((item) => (
                      <tr key={item.slug}>
                        <td className="py-2.5 font-medium text-slate-900 dark:text-slate-100 truncate max-w-[200px]">
                          {item.title}
                        </td>
                        <td className="py-2.5 text-right">{item.humanViews}</td>
                        <td className="py-2.5 text-right">{item.botViews}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 4: ADSENSE & LEGAL COMPLIANCE */}
      {tab === 'adsense' && (
        <AdSenseComplianceTab
          config={config}
          notes={notes}
          session={session}
          storage={storage}
          onSaveAdsenseConfig={(nextAdsense) => {
            const updated = saveRuntimeConfigOverride({ adsense: nextAdsense });
            setCfgDraft(updated);
            onConfigChanged(updated);
          }}
          onOpenLegalPage={onOpenLegalPage}
        />
      )}

      {/* TAB 5: SETTINGS, PALETTE PICKER & CONFIG EXPORT */}
      {tab === 'settings' && (
        <div className="space-y-6">
          {/* Top Config Parts Shortcut Menu */}
          {renderSettingsShortcutBar('top')}

          {/* Curated 13-Palette Selector (Karakter Umum + Koleksi Sampul Album Iron Maiden) */}
          <section
            id="cfg-palette"
            className="scroll-mt-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-6 space-y-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 mb-1">
                  <Palette className="w-5 h-5 ml-accent-text" />
                  <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
                    Pilihan Palet Warna Adaptif ({THEME_PALETTES.length} Tema)
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pilih tema warna dan tentukan langsung di tiap palet apakah menggunakan <strong>BG Putih (Terang)</strong> atau <strong>BG Gelap (Dark)</strong>.
                </p>
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSelectPalette(cfgDraft.site.palette, 'light')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    !isDark
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>Dasar Putih</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectPalette(cfgDraft.site.palette, 'dark')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    isDark
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dasar Gelap</span>
                </button>
              </div>
            </div>

            {(
              [
                {
                  category: 'standard' as const,
                  heading: 'Palet Karakter Umum',
                },
                {
                  category: 'iron-maiden' as const,
                  heading: 'Edisi Sampul Album Iron Maiden',
                },
              ]
            ).map((group) => (
              <div key={group.category} className="space-y-3">
                <h4 className="text-xs font-display font-bold text-slate-700 dark:text-slate-300 border-b border-slate-100 dark:border-slate-800 pb-2">
                  {group.heading}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {THEME_PALETTES.filter((p) => p.category === group.category).map((palette) => {
                    const isSelected = cfgDraft.site.palette === palette.id;
                    const activeLightHere = isSelected && !isDark;
                    const activeDarkHere = isSelected && isDark;

                    return (
                      <div
                        key={palette.id}
                        className={`p-4 rounded-xl border transition-all flex flex-col justify-between gap-3 ${
                          isSelected
                            ? 'ml-accent-border ring-2 ring-[var(--ml-accent)] bg-slate-50/70 dark:bg-slate-800/70'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectPalette(palette.id)}
                          className="text-left w-full"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                              {palette.persona}
                            </span>
                            {isSelected && (
                              <span className="text-[11px] font-semibold ml-accent-text">
                                Aktif ({isDark ? 'Gelap' : 'Putih'})
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-display font-bold text-slate-900 dark:text-white">
                            {palette.name}
                          </p>
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            {palette.description}
                          </p>
                        </button>

                        <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {palette.colors.map((hex, idx) => (
                              <span
                                key={`${hex}-${idx}`}
                                title={hex}
                                className="w-5 h-5 rounded-md border border-slate-300/70 dark:border-slate-600/70 shrink-0"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                          {palette.category === 'iron-maiden' && (
                            <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                              {palette.colors.join(' · ')}
                            </p>
                          )}

                          {/* Per-palette Background Mode Selector: BG Putih (Light) vs BG Gelap (Dark) */}
                          <div className="grid grid-cols-2 gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => handleSelectPalette(palette.id, 'light')}
                              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                                activeLightHere
                                  ? 'ml-accent-border bg-white text-slate-900 ring-1 ring-[var(--ml-accent)] shadow-xs'
                                  : 'border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/50 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-slate-300 shrink-0"
                                style={{ backgroundColor: palette.lightCanvas }}
                              />
                              <Sun className="w-3 h-3 shrink-0" />
                              <span>BG Putih</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleSelectPalette(palette.id, 'dark')}
                              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                                activeDarkHere
                                  ? 'ml-accent-border bg-slate-900 text-white ring-1 ring-[var(--ml-accent)] shadow-xs'
                                  : 'border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-slate-500 shrink-0"
                                style={{ backgroundColor: palette.darkCanvas }}
                              />
                              <Moon className="w-3 h-3 shrink-0" />
                              <span>BG Gelap</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>

          <form
            onSubmit={handleSaveSettings}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-6 space-y-6"
          >
            <div>
              <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
                {en
                  ? 'Website Language, Site Identity, Pagination & Storage Mode'
                  : 'Bahasa Website, Identitas Situs, Paginasi & Mode Penyimpanan'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {en
                  ? 'Select the active editorial language (Indonesian or English), brand title, logo styling, pagination, and Mode A / Mode B storage.'
                  : 'Pilih bahasa seluruh antarmuka situs (Indonesia atau Inggris), ubah nama situs, jumlah catatan per halaman, serta pilih Mode A atau Mode B.'}
              </p>
            </div>

            {/* Editor Language Selector: Bahasa Indonesia (Default) vs English */}
            <div
              id="cfg-language-storage"
              className="scroll-mt-24 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Languages className="w-4 h-4 ml-accent-text shrink-0" />
                  <span className="text-xs font-display font-bold text-slate-900 dark:text-white">
                    {en
                      ? 'Website Language (SEO hreflang, JSON-LD, Navigation & AdSense Pages)'
                      : 'Bahasa Website (Berdampak ke hreflang, JSON-LD, Navigasi & Halaman Syarat AdSense)'}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  site.language = &quot;{cfgDraft.site.language}&quot;
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleChangeLanguage('id-ID')}
                  className={`p-3.5 rounded-xl border text-left transition-colors ${
                    cfgDraft.site.language !== 'en-US'
                      ? 'ml-accent-border ml-accent-soft-bg ring-1 ring-[var(--ml-accent)]'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-display font-bold text-slate-900 dark:text-white">
                      Bahasa Indonesia (Default)
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      id-ID · hreflang=&quot;id&quot;
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    {en
                      ? 'Sets <html lang="id">, og:locale="id_ID", JSON-LD inLanguage="id-ID", Indonesian navigation, and Indonesian AdSense legal pages.'
                      : 'Mengatur <html lang="id">, hreflang="id", og:locale="id_ID", JSON-LD inLanguage="id-ID", navigasi, dan 5 halaman syarat AdSense berbahasa Indonesia.'}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleChangeLanguage('en-US')}
                  className={`p-3.5 rounded-xl border text-left transition-colors ${
                    cfgDraft.site.language === 'en-US'
                      ? 'ml-accent-border ml-accent-soft-bg ring-1 ring-[var(--ml-accent)]'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-display font-bold text-slate-900 dark:text-white">
                      English (Global)
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      en-US · hreflang=&quot;en&quot;
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    {en
                      ? 'Sets <html lang="en">, og:locale="en_US", JSON-LD inLanguage="en-US", English navigation, and English AdSense compliance pages.'
                      : 'Mengatur <html lang="en">, hreflang="en", og:locale="en_US", JSON-LD inLanguage="en-US", navigasi Inggris, dan 5 halaman syarat AdSense berbahasa Inggris.'}
                  </p>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setCfgDraft((p) => ({ ...p, storageMode: 'github' }))}
                className={`p-4 rounded-xl border text-left transition-colors ${
                  cfgDraft.storageMode === 'github'
                    ? 'ml-accent-border ml-accent-soft-bg'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <p className="text-sm font-display font-bold text-slate-900 dark:text-white">
                  Mode A — GitHub Repo Only
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {en
                    ? 'Zero Database. Markdown & WebP stored directly in your GitHub repository.'
                    : 'Zero Database. Markdown & WebP disimpan langsung ke repository GitHub.'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setCfgDraft((p) => ({ ...p, storageMode: 'd1' }))}
                className={`p-4 rounded-xl border text-left transition-colors ${
                  cfgDraft.storageMode === 'd1'
                    ? 'ml-accent-border ml-accent-soft-bg'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <p className="text-sm font-display font-bold text-slate-900 dark:text-white">
                  Mode B — Cloudflare D1 + Worker
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {en
                    ? 'Managed SQLite database, live crawler bot stats, and WebP image API.'
                    : 'Database SQLite terkelola, statistik bot crawler live, dan API gambar WebP.'}
                </p>
              </button>
            </div>

            <div id="cfg-brand-logo" className="scroll-mt-24 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {en ? 'Site Title (Brand & Hero Headline)' : 'Judul Situs (Brand & Judul Beranda)'}
                </label>
                <input
                  type="text"
                  value={cfgDraft.site.title}
                  onChange={(e) => handleLiveSiteAppearance({ title: e.target.value })}
                  placeholder="Mind Log"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {en ? 'Author Name' : 'Nama Penulis (Author)'}
                </label>
                <input
                  type="text"
                  value={cfgDraft.site.author}
                  onChange={(e) =>
                    setCfgDraft((p) => ({ ...p, site: { ...p.site, author: e.target.value } }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {en ? 'Notes per Page (Pagination)' : 'Catatan per Halaman (Paginasi)'}
                </label>
                <select
                  value={cfgDraft.site.notesPerPage}
                  onChange={(e) =>
                    setCfgDraft((p) => ({
                      ...p,
                      site: { ...p.site, notesPerPage: Number(e.target.value) },
                    }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value={3}>3 {en ? 'notes / page' : 'catatan / halaman'}</option>
                  <option value={5}>5 {en ? 'notes / page' : 'catatan / halaman'}</option>
                  <option value={8}>8 {en ? 'notes / page' : 'catatan / halaman'}</option>
                  <option value={10}>10 {en ? 'notes / page' : 'catatan / halaman'}</option>
                  <option value={15}>15 {en ? 'notes / page' : 'catatan / halaman'}</option>
                </select>
              </div>

              {/* Pengaturan Gaya Logo CSS + Slogan Logo + Pratinjau Live */}
              <div className="sm:col-span-3 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="logo-style-select" className="block text-xs font-semibold mb-1">
                        Mode Gaya Logo Header (CSS Murni)
                      </label>
                      <select
                        id="logo-style-select"
                        value={cfgDraft.site.logoStyle}
                        onChange={(e) =>
                          handleLiveSiteAppearance({ logoStyle: e.target.value as LogoStyleMode })
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        {LOGO_STYLE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {
                          LOGO_STYLE_OPTIONS.find((opt) => opt.id === cfgDraft.site.logoStyle)
                            ?.description
                        }
                      </p>
                    </div>

                    <div>
                      <label htmlFor="logo-slogan-input" className="block text-xs font-semibold mb-1">
                        Slogan Logo (Opsional)
                      </label>
                      <input
                        id="logo-slogan-input"
                        type="text"
                        value={cfgDraft.site.logoSlogan}
                        onChange={(e) => handleLiveSiteAppearance({ logoSlogan: e.target.value })}
                        placeholder="Kosongkan untuk header ringkas, atau isi tagline singkat..."
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 ml-canvas space-y-2">
                    <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Pratinjau Live Logo Header ({isDark ? 'BG Gelap' : 'BG Putih'})
                    </span>
                    <div className="py-2">
                      <div
                        data-logo-variant={resolveLogoVariant(
                          cfgDraft.site.palette,
                          cfgDraft.site.logoStyle
                        )}
                        className="ml-logo"
                      >
                        <span className="ml-logo-wordmark">
                          <span className="ml-logo-text">
                            {(cfgDraft.site.title || '').trim() || 'Mind Log'}
                          </span>
                        </span>
                        {cfgDraft.site.logoSlogan.trim() && (
                          <span className="ml-logo-slogan">
                            {cfgDraft.site.logoSlogan.trim()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div id="cfg-hero-footer" className="sm:col-span-3 scroll-mt-24">
                <label className="block text-xs font-semibold mb-1">
                  {en
                    ? 'Site Description (Frontpage Subtitle & Default SEO)'
                    : 'Deskripsi Situs (Subjudul Beranda & SEO Default)'}
                </label>
                <input
                  type="text"
                  value={cfgDraft.site.description}
                  onChange={(e) => handleLiveSiteAppearance({ description: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              {/* Pengaturan Baris Info Hero Beranda (Eyebrow di atas judul utama) */}
              <div className="sm:col-span-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={cfgDraft.site.showHeroKicker !== false}
                      onChange={(e) =>
                        handleLiveSiteAppearance({ showHeroKicker: e.target.checked })
                      }
                      className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-[var(--ml-accent)]"
                    />
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {en
                        ? 'Show Hero Eyebrow Line (small info line above frontpage title)'
                        : 'Tampilkan Baris Info Hero (teks kecil di atas judul beranda)'}
                    </span>
                  </label>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    site.showHeroKicker = {String(cfgDraft.site.showHeroKicker !== false)}
                  </span>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label
                      htmlFor="hero-kicker-input"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {en
                        ? 'Custom Hero Eyebrow Text (Optional)'
                        : 'Teks Kustom Baris Info Hero (Opsional)'}
                    </label>
                    {cfgDraft.site.heroKicker.trim() && (
                      <button
                        type="button"
                        onClick={() => handleLiveSiteAppearance({ heroKicker: '' })}
                        className="text-[11px] font-medium ml-accent-text hover:underline"
                      >
                        {en ? 'Reset to auto text' : 'Kembalikan ke teks otomatis'}
                      </button>
                    )}
                  </div>
                  <input
                    id="hero-kicker-input"
                    type="text"
                    disabled={cfgDraft.site.showHeroKicker === false}
                    value={cfgDraft.site.heroKicker}
                    onChange={(e) => handleLiveSiteAppearance({ heroKicker: e.target.value })}
                    placeholder={
                      en
                        ? 'Leave blank for auto: Storage Mode · Partial AES-GCM Encryption · Auto-SEO JSON-LD'
                        : 'Kosongkan untuk otomatis: Mode Penyimpanan · Enkripsi Parsial AES-GCM · Auto-SEO JSON-LD'
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {en
                      ? 'Leave empty to display the automatic status line, fill with your own tagline, or uncheck above to hide it completely.'
                      : 'Kosongkan untuk menampilkan baris status otomatis, isi dengan teks kustom Anda sendiri, atau hilangkan centang di atas untuk menyembunyikannya.'}
                  </p>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">
                  Footer Copyright (Tahun Otomatis)
                </label>
                <input
                  type="text"
                  value={cfgDraft.site.footerCopyright}
                  onChange={(e) =>
                    setCfgDraft((p) => ({
                      ...p,
                      site: { ...p.site, footerCopyright: e.target.value },
                    }))
                  }
                  placeholder="Pak Proyek"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Pratinjau: <span className="font-medium">{formatFooterCopyright(cfgDraft.site.footerCopyright)}</span> (gunakan <code className="font-mono">{'{year}'}</code> bila ingin mengatur posisi tahun secara khusus).
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Nomor WhatsApp / Link wa.me (Opsional)
                </label>
                <input
                  type="text"
                  value={cfgDraft.site.footerWhatsapp}
                  onChange={(e) =>
                    setCfgDraft((p) => ({
                      ...p,
                      site: { ...p.site, footerWhatsapp: e.target.value },
                    }))
                  }
                  placeholder="+628986886061"
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {buildWaMeUrl(cfgDraft.site.footerWhatsapp)
                    ? `Link: ${buildWaMeUrl(cfgDraft.site.footerWhatsapp)}`
                    : 'Kosongkan jika tidak ingin menampilkan tautan WhatsApp.'}
                </p>
              </div>
            </div>

            <div id="cfg-backend-security" className="scroll-mt-24 space-y-6 pt-2 border-t border-slate-200 dark:border-slate-800">
            {cfgDraft.storageMode === 'github' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">GitHub Username / Owner</label>
                  <input
                    type="text"
                    value={cfgDraft.github.owner}
                    onChange={(e) =>
                      setCfgDraft((p) => ({
                        ...p,
                        github: { ...p.github, owner: e.target.value },
                      }))
                    }
                    placeholder="misal: budi-dev"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Nama Repository</label>
                  <input
                    type="text"
                    value={cfgDraft.github.repo}
                    onChange={(e) =>
                      setCfgDraft((p) => ({
                        ...p,
                        github: { ...p.github, repo: e.target.value },
                      }))
                    }
                    placeholder="misal: mind-log"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Branch</label>
                  <input
                    type="text"
                    value={cfgDraft.github.branch}
                    onChange={(e) =>
                      setCfgDraft((p) => ({
                        ...p,
                        github: { ...p.github, branch: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold mb-1">URL Cloudflare Worker (Mode B)</label>
                <input
                  type="url"
                  value={cfgDraft.d1.workerUrl}
                  onChange={(e) =>
                    setCfgDraft((p) => ({
                      ...p,
                      d1: { ...p.d1, workerUrl: e.target.value },
                    }))
                  }
                  placeholder="https://mindlog-api.username.workers.dev"
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            )}

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <label className="block text-xs font-semibold">
                Ubah Password Editor Room Lokal (Opsional, PBKDF2 210k iterasi, min. 8 karakter)
              </label>
              <input
                type="password"
                value={newAdminPass}
                onChange={(e) => setNewAdminPass(e.target.value)}
                placeholder="Kosongkan jika tidak ingin mengganti password..."
                className="w-full max-w-md px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Untuk produksi publik, utamakan login dengan GitHub Fine-Grained PAT (Mode A) atau ADMIN_SECRET acak &gt;= 32 karakter + ALLOWED_ORIGIN spesifik (Mode B).
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap items-center gap-2">
                {cfgDraft.storageMode === 'github' && session.githubToken && (
                  <button
                    type="button"
                    disabled={syncingSeo}
                    onClick={handleSyncSeoToGitHub}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Globe className="w-3.5 h-3.5 ml-accent-text" />
                    <span>{syncingSeo ? 'Mengunggah...' : 'Commit sitemap.xml ke GitHub'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    clearRuntimeConfigOverride();
                    window.location.reload();
                  }}
                  className="px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  {en ? 'Reset to default config.js' : 'Reset ke config.js bawaan'}
                </button>
              </div>

              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg ml-cta-btn transition-opacity min-h-[40px]"
              >
                {en ? 'Save Settings' : 'Simpan Pengaturan'}
              </button>
            </div>
            </div>
          </form>

          {/* Export config.js helper */}
          <section
            id="cfg-export"
            className="scroll-mt-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {en ? 'Copy to ' : 'Salin ke '}
                <code className="font-mono">public/config.js</code>
                {en ? ' for permanent deployment' : ' untuk deploy permanen'}
              </span>
              <button
                type="button"
                onClick={handleCopyConfigJs}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {copiedConfig ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedConfig ? (en ? 'Copied' : 'Tersalin') : en ? 'Copy config.js' : 'Salin config.js'}</span>
              </button>
            </div>
            <pre className="p-4 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto bg-slate-50 dark:bg-[#0B1120]">
              {exportConfigJsContent(cfgDraft)}
            </pre>
          </section>

          {/* Bottom Config Parts Shortcut Menu */}
          {renderSettingsShortcutBar('bottom')}
        </div>
      )}
    </main>
  );
}
