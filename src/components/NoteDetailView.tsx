import { ArrowLeft, ArrowRight, Check, Copy, Edit3, Lock, Share2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { isEnglishLang, normalizeSiteLanguage } from '../lib/i18n';
import { renderSafeMarkdownHtml, splitContentSegments } from '../lib/markdown';
import { buildNotePublicUrl } from '../lib/seo';
import type { DevLogConfig, Note, SiteLanguage } from '../types/note';
import { LockedBlockCard } from './LockedBlockCard';
import { ShareBar } from './ShareBar';

interface NoteDetailViewProps {
  config: DevLogConfig;
  note: Note;
  allPublishedNotes: Note[];
  isAuthenticated: boolean;
  onBack: () => void;
  onOpenNote: (slug: string) => void;
  onSelectTag: (tag: string) => void;
  onEditNote: (note: Note) => void;
}

function formatDateLong(iso: string, language: SiteLanguage): string {
  try {
    return new Date(iso).toLocaleDateString(normalizeSiteLanguage(language), {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

export function NoteDetailView({
  config,
  note,
  allPublishedNotes,
  isAuthenticated,
  onBack,
  onOpenNote,
  onSelectTag,
  onEditNote,
}: NoteDetailViewProps) {
  const [linkCopied, setLinkCopied] = useState(false);
  const en = isEnglishLang(config.site.language);

  const segments = useMemo(() => splitContentSegments(note.contentMd), [note.contentMd]);

  const { prevNote, nextNote, relatedNotes } = useMemo(() => {
    const idx = allPublishedNotes.findIndex((n) => n.slug === note.slug);
    const prev = idx > 0 ? allPublishedNotes[idx - 1] : null;
    const next = idx >= 0 && idx < allPublishedNotes.length - 1 ? allPublishedNotes[idx + 1] : null;

    const noteTags = new Set(note.tags);
    const related = allPublishedNotes
      .filter((n) => n.slug !== note.slug)
      .map((candidate) => ({
        note: candidate,
        overlap: candidate.tags.filter((t) => noteTags.has(t)).length,
      }))
      .filter((item) => item.overlap > 0)
      .sort((a, b) => b.overlap - a.overlap || b.note.updatedAt.localeCompare(a.note.updatedAt))
      .slice(0, 3)
      .map((item) => item.note);

    return { prevNote: prev, nextNote: next, relatedNotes: related };
  }, [allPublishedNotes, note]);

  const publicShareUrl = useMemo(() => {
    const base =
      config.site.baseUrl || (typeof window !== 'undefined' ? window.location.origin : '');
    return buildNotePublicUrl(base, note.slug);
  }, [config.site.baseUrl, note.slug]);

  const handleShareLink = async () => {
    try {
      await navigator.clipboard.writeText(publicShareUrl);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{en ? 'Back to All Notes' : 'Kembali ke Daftar Catatan'}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShareLink}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors min-h-[38px]"
          >
            {linkCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>{linkCopied ? (en ? 'Link Copied' : 'Tautan Tersalin') : en ? 'Copy Link' : 'Salin Tautan'}</span>
          </button>

          {isAuthenticated && (
            <button
              type="button"
              onClick={() => onEditNote(note)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg ml-cta-btn transition-opacity min-h-[38px]"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{en ? 'Edit Note' : 'Edit Catatan'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Article Header */}
      <article>
        <header className="mb-8">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mb-3 tabular-nums">
            <span>{note.author}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={note.updatedAt}>
              {en ? 'Updated' : 'Diperbarui'} {formatDateLong(note.updatedAt, config.site.language)}
            </time>
            <span aria-hidden="true">·</span>
            <span>
              {note.readingTimeMin} {en ? 'min read' : 'menit baca'}
            </span>
            {note.status === 'draft' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-amber-700 dark:text-amber-400">Draft (Noindex)</span>
              </>
            )}
            {note.hasLockedBlocks && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                  <Lock className="w-3 h-3" />
                  <span>
                    {note.lockedCount}{' '}
                    {en
                      ? note.lockedCount === 1
                        ? 'encrypted block'
                        : 'encrypted blocks'
                      : 'blok terenkripsi'}
                  </span>
                </span>
              </>
            )}
          </div>

          <h1 className="text-2xl sm:text-4xl font-display font-bold tracking-tight text-slate-900 dark:text-white leading-[1.2] text-balance">
            {note.title}
          </h1>

          {note.tags.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>{en ? 'Topics:' : 'Topik:'}</span>
              {note.tags.map((tag, idx) => (
                <span key={tag} className="inline-flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectTag(tag)}
                    className="font-medium ml-accent-text hover:underline"
                  >
                    #{tag}
                  </button>
                  {idx < note.tags.length - 1 && <span aria-hidden="true">·</span>}
                </span>
              ))}
            </div>
          )}

          {note.coverImage && (
            <figure className="mt-6">
              <img
                src={note.coverImage}
                alt={note.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-[420px] object-cover rounded-xl border border-slate-200 dark:border-slate-800"
              />
            </figure>
          )}
        </header>

        {/* Segmented Content: Public Markdown + Encrypted Locked Blocks */}
        <div className="space-y-2">
          {segments.map((seg, idx) => {
            if (seg.type === 'locked' && seg.lockedBlock) {
              return (
                <LockedBlockCard
                  key={`${seg.lockedBlock.id}-${idx}`}
                  block={seg.lockedBlock}
                  language={config.site.language}
                />
              );
            }
            const html = renderSafeMarkdownHtml(seg.content);
            return (
              <div
                key={`md-${idx}`}
                className="devlog-prose"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          })}
        </div>
      </article>

      <ShareBar
        title={`${note.title} — ${config.site.title}`}
        url={publicShareUrl}
        compact
        language={config.site.language}
      />

      {/* Previous / Next Note Navigation */}
      {(prevNote || nextNote) && (
        <nav
          aria-label={en ? 'Note navigation' : 'Navigasi antar catatan'}
          className="mt-14 pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          {prevNote ? (
            <button
              type="button"
              onClick={() => onOpenNote(prevNote.slug)}
              className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-blue-500/60 transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-1">
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{en ? 'Newer Note' : 'Catatan Lebih Baru'}</span>
              </span>
              <p className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                {prevNote.title}
              </p>
            </button>
          ) : (
            <div />
          )}

          {nextNote && (
            <button
              type="button"
              onClick={() => onOpenNote(nextNote.slug)}
              className="text-left sm:text-right p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-blue-500/60 transition-colors"
            >
              <span className="inline-flex items-center justify-end gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-1">
                <span>{en ? 'Older Note' : 'Catatan Sebelumnya'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
              <p className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                {nextNote.title}
              </p>
            </button>
          )}
        </nav>
      )}

      {/* Related Notes by Tags */}
      {relatedNotes.length > 0 && (
        <section className="mt-10 pt-8 border-t border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 mb-4">
            {en ? 'Related Notes by Topic' : 'Catatan Terkait Berdasarkan Topik'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {relatedNotes.map((rel) => (
              <button
                key={rel.slug}
                type="button"
                onClick={() => onOpenNote(rel.slug)}
                className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-blue-500/60 transition-colors flex flex-col justify-between"
              >
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                    {rel.tags.slice(0, 2).join(' · ')}
                  </p>
                  <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                    {rel.title}
                  </h3>
                </div>
                <span className="mt-3 text-xs font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1">
                  {en ? 'Read note' : 'Baca catatan'}
                  <Copy className="w-3 h-3 hidden" />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
