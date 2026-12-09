import {
  Bold,
  Code2,
  Eye,
  Heading2,
  ImagePlus,
  Italic,
  Lock,
  MessageSquareText,
  Save,
  Sparkles,
  Table,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { encryptSecretText } from '../lib/crypto';
import { compressImageToWebP } from '../lib/imageCompressor';
import {
  buildLockedBlockMarkup,
  calculateReadingTime,
  countLockedBlocks,
  extractPublicExcerpt,
  renderSafeMarkdownHtml,
  slugifyTitle,
  splitContentSegments,
} from '../lib/markdown';
import {
  detectPasteSource,
  formatAiToMarkdown,
  formatWhatsAppToMarkdown,
} from '../lib/smartPaste';
import type { StorageAdapter } from '../lib/storage/adapter';
import type { Note, NoteStatus } from '../types/note';
import { LockedBlockCard } from './LockedBlockCard';

interface NoteEditorProps {
  initialNote?: Note | null;
  defaultAuthor: string;
  storage: StorageAdapter;
  onSaveSuccess: (saved: Note) => void;
  onCancel: () => void;
}

export function NoteEditor({
  initialNote,
  defaultAuthor,
  storage,
  onSaveSuccess,
  onCancel,
}: NoteEditorProps) {
  const isEditing = Boolean(initialNote);
  const [title, setTitle] = useState(initialNote?.title || '');
  const [slug, setSlug] = useState(initialNote?.slug || '');
  const [manualSlug, setManualSlug] = useState(Boolean(initialNote));
  const [status, setStatus] = useState<NoteStatus>(initialNote?.status || 'published');
  const [tags, setTags] = useState<string[]>(initialNote?.tags || []);
  const [tagInput, setTagInput] = useState('');
  const [summary, setSummary] = useState(initialNote?.summary || '');
  const [coverImage, setCoverImage] = useState(initialNote?.coverImage || '');
  const [contentMd, setContentMd] = useState(initialNote?.contentMd || '');

  const [editorTab, setEditorTab] = useState<'write' | 'preview'>('write');
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  // Smart Paste Banner State
  const [pasteHint, setPasteHint] = useState<{
    source: 'whatsapp' | 'ai';
    rawClip: string;
  } | null>(null);

  // Quick Smart Paste Modal fallback when clipboard read requires manual paste
  const [pasteModalMode, setPasteModalMode] = useState<'whatsapp' | 'ai' | null>(null);
  const [pasteModalText, setPasteModalText] = useState('');

  // Lock Block Modal State
  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [lockHintLabel, setLockHintLabel] = useState('Kredensial / Bagian Sensitif');
  const [lockPlainText, setLockPlainText] = useState('');
  const [lockPassword, setLockPassword] = useState('');
  const [lockSelectionRange, setLockSelectionRange] = useState<{ start: number; end: number } | null>(
    null
  );
  const [encrypting, setEncrypting] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!manualSlug) {
      setSlug(slugifyTitle(val));
    }
  };

  const addTag = (raw: string) => {
    const clean = raw
      .split(',')
      .map((t) => t.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-'))
      .filter(Boolean);
    if (clean.length === 0) return;
    setTags((prev) => Array.from(new Set([...prev, ...clean])));
    setTagInput('');
  };

  const insertAtCursor = (snippet: string, replaceRange?: { start: number; end: number }) => {
    const el = textareaRef.current;
    if (!el) {
      setContentMd((prev) => (prev ? `${prev}\n${snippet}` : snippet));
      return;
    }
    const start = replaceRange ? replaceRange.start : el.selectionStart;
    const end = replaceRange ? replaceRange.end : el.selectionEnd;
    const next = contentMd.slice(0, start) + snippet + contentMd.slice(end);
    setContentMd(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const wrapSelection = (before: string, after: string, fallbackText: string) => {
    const el = textareaRef.current;
    if (!el) {
      insertAtCursor(`${before}${fallbackText}${after}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = contentMd.slice(start, end) || fallbackText;
    insertAtCursor(`${before}${selected}${after}`, { start, end });
  };

  const handleOpenLockModal = () => {
    const el = textareaRef.current;
    if (el) {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const selected = contentMd.slice(start, end);
      setLockSelectionRange({ start, end });
      setLockPlainText(selected);
    } else {
      setLockSelectionRange(null);
      setLockPlainText('');
    }
    setLockHintLabel('Kredensial / Bagian Sensitif');
    setLockPassword('');
    setLockModalOpen(true);
  };

  const handleInsertEncryptedBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lockPlainText.trim()) {
      setFeedback({ type: 'error', text: 'Isi teks rahasia yang ingin dikunci tidak boleh kosong.' });
      return;
    }
    if (lockPassword.length < 4) {
      setFeedback({ type: 'error', text: 'Password gembok minimal 4 karakter.' });
      return;
    }

    setEncrypting(true);
    try {
      const encrypted = await encryptSecretText(lockPlainText, lockPassword);
      const id = `sec-${Date.now().toString(36)}`;
      const markup = `\n${buildLockedBlockMarkup(id, lockHintLabel, encrypted)}\n`;
      insertAtCursor(markup, lockSelectionRange || undefined);
      setLockModalOpen(false);
      setLockPlainText('');
      setLockPassword('');
      setFeedback({
        type: 'info',
        text: 'Blok berhasil dienkripsi dengan AES-GCM 256-bit dan disisipkan ke catatan.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengenkripsi teks.',
      });
    } finally {
      setEncrypting(false);
    }
  };

  const handleSmartPasteAction = async (mode: 'whatsapp' | 'ai') => {
    try {
      const clipText = await navigator.clipboard.readText();
      if (clipText && clipText.trim()) {
        const formatted =
          mode === 'whatsapp' ? formatWhatsAppToMarkdown(clipText) : formatAiToMarkdown(clipText);
        insertAtCursor(formatted);
        setFeedback({
          type: 'info',
          text:
            mode === 'whatsapp'
              ? 'Teks WhatsApp berhasil dikonversi menjadi Markdown bersih.'
              : 'Output AI (LLM) berhasil dirapikan dan disisipkan.',
        });
        return;
      }
    } catch {
      // Clipboard API blocked or empty; fall back to clean paste modal
    }
    setPasteModalMode(mode);
    setPasteModalText('');
  };

  const handleApplyPasteModal = () => {
    if (!pasteModalMode || !pasteModalText.trim()) return;
    const formatted =
      pasteModalMode === 'whatsapp'
        ? formatWhatsAppToMarkdown(pasteModalText)
        : formatAiToMarkdown(pasteModalText);
    insertAtCursor(formatted);
    setPasteModalMode(null);
    setPasteModalText('');
    setFeedback({
      type: 'info',
      text: 'Teks berhasil diformat dan disisipkan ke editor.',
    });
  };

  const handleImageFiles = async (files: FileList | File[]) => {
    const fileArr = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (fileArr.length === 0) return;

    setUploadingImage(true);
    setFeedback(null);
    try {
      for (const file of fileArr) {
        const compressed = await compressImageToWebP(file);
        const uploadedUrl = await storage.uploadImage(compressed);
        const altText = file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ');
        insertAtCursor(`\n![${altText}](${uploadedUrl})\n`);
        if (!coverImage) {
          setCoverImage(uploadedUrl);
        }
        const origKb = Math.round(compressed.originalSizeBytes / 1024);
        const nextKb = Math.round(compressed.sizeBytes / 1024);
        setFeedback({
          type: 'info',
          text: `Gambar dikompresi ke WebP (${origKb} KB → ${nextKb} KB) dan disisipkan.`,
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengompres atau mengunggah gambar.',
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleTextareaPaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    // 1. Cek jika clipboard berisi gambar (Screenshot / Ctrl+V)
    const items = Array.from(e.clipboardData.items);
    const imageFiles: File[] = [];
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) imageFiles.push(f);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      await handleImageFiles(imageFiles);
      return;
    }

    // 2. Deteksi teks WA / AI agar user bisa konversi sekali klik
    const pastedText = e.clipboardData.getData('text/plain');
    if (pastedText) {
      const detected = detectPasteSource(pastedText);
      if (detected === 'whatsapp' || detected === 'ai') {
        setPasteHint({ source: detected, rawClip: pastedText });
      }
    }
  };

  const handleConvertLastPaste = () => {
    if (!pasteHint) return;
    const converted =
      pasteHint.source === 'whatsapp'
        ? formatWhatsAppToMarkdown(pasteHint.rawClip)
        : formatAiToMarkdown(pasteHint.rawClip);

    // Ganti teks mentah terakhir jika masih ada persis di dalam editor
    if (contentMd.includes(pasteHint.rawClip)) {
      setContentMd(contentMd.replace(pasteHint.rawClip, converted));
    } else {
      insertAtCursor(converted);
    }
    setPasteHint(null);
    setFeedback({
      type: 'info',
      text: 'Teks hasil tempel berhasil dirapikan ke Markdown.',
    });
  };

  const handleSubmitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFeedback({ type: 'error', text: 'Judul catatan wajib diisi.' });
      return;
    }
    const finalSlug = (slug.trim() || slugifyTitle(title)).toLowerCase();
    if (!finalSlug) {
      setFeedback({ type: 'error', text: 'Slug URL tidak valid.' });
      return;
    }
    if (!contentMd.trim()) {
      setFeedback({ type: 'error', text: 'Isi catatan masih kosong.' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const now = new Date().toISOString();
      const lockedCount = countLockedBlocks(contentMd);
      const notePayload: Note = {
        id: initialNote?.id || finalSlug,
        slug: finalSlug,
        title: title.trim(),
        summary: summary.trim() || extractPublicExcerpt(contentMd, 158),
        contentMd: contentMd.trim(),
        tags,
        status,
        hasLockedBlocks: lockedCount > 0,
        lockedCount,
        coverImage: coverImage.trim() || undefined,
        author: initialNote?.author || defaultAuthor || 'Developer Owner',
        readingTimeMin: calculateReadingTime(contentMd),
        createdAt: initialNote?.createdAt || now,
        updatedAt: now,
        sha: initialNote?.sha,
      };

      const saved = await storage.saveNote(notePayload);
      onSaveSuccess(saved);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan catatan.',
      });
    } finally {
      setSaving(false);
    }
  };

  const previewSegments = useMemo(() => splitContentSegments(contentMd), [contentMd]);

  return (
    <form onSubmit={handleSubmitNote} className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-display font-bold text-slate-900 dark:text-white">
            {isEditing ? 'Edit Catatan' : 'Tulis Catatan Baru'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Mendukung Markdown, Smart Paste WA/AI, gambar WebP otomatis, dan enkripsi parsial AES-GCM.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[40px]"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-blue-600 hover:opacity-90 disabled:opacity-60 min-h-[40px]"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : status === 'published' ? 'Simpan & Terbitkan' : 'Simpan Draft'}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`px-4 py-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
            feedback.type === 'error'
              ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300'
              : 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Tutup pesan">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Metadata Fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Judul Catatan
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Misal: Konfigurasi Nginx Reverse Proxy & SSL"
            className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 min-h-[42px]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Slug URL Bersih
            </label>
            {manualSlug && (
              <button
                type="button"
                onClick={() => {
                  setManualSlug(false);
                  setSlug(slugifyTitle(title));
                }}
                className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline"
              >
                Otomatis dari judul
              </button>
            )}
          </div>
          <input
            type="text"
            value={slug}
            onChange={(e) => {
              setManualSlug(true);
              setSlug(e.target.value);
            }}
            placeholder="konfigurasi-nginx-ssl"
            className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 min-h-[42px]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Tag / Topik (tekan Enter atau koma)
          </label>
          <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 min-h-[42px]">
            {tags.map((t) => (
              <span
                key={t}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              >
                <span>#{t}</span>
                <button
                  type="button"
                  onClick={() => setTags((prev) => prev.filter((item) => item !== t))}
                  aria-label={`Hapus tag ${t}`}
                  className="text-slate-400 hover:text-red-600"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            <input
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  addTag(tagInput);
                }
              }}
              onBlur={() => addTag(tagInput)}
              placeholder={tags.length === 0 ? 'devops, linux, react' : 'Tambah tag...'}
              className="flex-1 min-w-[120px] bg-transparent text-sm text-slate-900 dark:text-slate-100 focus:outline-none px-1"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Status Publikasi
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 min-h-[42px]">
              <button
                type="button"
                onClick={() => setStatus('published')}
                className={`text-xs font-semibold rounded-md transition-colors ${
                  status === 'published'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Published
              </button>
              <button
                type="button"
                onClick={() => setStatus('draft')}
                className={`text-xs font-semibold rounded-md transition-colors ${
                  status === 'draft'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Draft
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              URL Gambar Sampul (Opsional)
            </label>
            <input
              type="text"
              value={coverImage}
              onChange={(e) => setCoverImage(e.target.value)}
              placeholder="Otomatis dari upload..."
              className="w-full px-3 py-2.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 min-h-[42px]"
            />
          </div>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
          Ringkasan SEO Publik (Opsional — otomatis dibuat dari paragraf publik jika kosong)
        </label>
        <input
          type="text"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Ringkasan singkat 1–2 kalimat untuk meta description Google..."
          className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 min-h-[40px]"
        />
      </div>

      {/* Editorial Toolbar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => wrapSelection('## ', '', 'Subjudul')}
              title="Heading 2"
              className="p-2 rounded-md text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <Heading2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => wrapSelection('**', '**', 'teks tebal')}
              title="Bold"
              className="p-2 rounded-md text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <Bold className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => wrapSelection('*', '*', 'teks miring')}
              title="Italic"
              className="p-2 rounded-md text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <Italic className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => wrapSelection('\n```bash\n', '\n```\n', 'echo "Hello DevLog"')}
              title="Blok Kode"
              className="p-2 rounded-md text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <Code2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                insertAtCursor('\n| Kolom 1 | Kolom 2 |\n| :--- | :--- |\n| Data A | Data B |\n')
              }
              title="Sisipkan Tabel"
              className="p-2 rounded-md text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <Table className="w-4 h-4" />
            </button>

            <span className="h-5 w-px bg-slate-300 dark:bg-slate-700 mx-1" aria-hidden="true" />

            {/* Smart Paste WA & AI */}
            <button
              type="button"
              onClick={() => handleSmartPasteAction('whatsapp')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <MessageSquareText className="w-3.5 h-3.5 text-emerald-600" />
              <span>Paste WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={() => handleSmartPasteAction('ai')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Rapikan Teks AI</span>
            </button>

            {/* Upload Image WebP */}
            <button
              type="button"
              disabled={uploadingImage}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap disabled:opacity-50"
            >
              <ImagePlus className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
              <span>{uploadingImage ? 'Mengompres WebP...' : 'Gambar WebP'}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleImageFiles(e.target.files);
                e.target.value = '';
              }}
            />

            {/* Tombol Gembok (Enkripsi Parsial) */}
            <button
              type="button"
              onClick={handleOpenLockModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-600 text-white hover:bg-amber-500 transition-colors whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Kunci Bagian (Gembok)</span>
            </button>
          </div>

          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-0.5">
            <button
              type="button"
              onClick={() => setEditorTab('write')}
              className={`px-3 py-1 text-xs font-semibold rounded-md ${
                editorTab === 'write'
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Editor
            </button>
            <button
              type="button"
              onClick={() => setEditorTab('preview')}
              className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded-md ${
                editorTab === 'preview'
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Pratinjau</span>
            </button>
          </div>
        </div>

        {/* Auto-detected Smart Paste suggestion bar */}
        {pasteHint && (
          <div className="px-4 py-2 bg-blue-50 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-blue-900 dark:text-blue-200">
              Terdeteksi teks bergaya{' '}
              <strong>{pasteHint.source === 'whatsapp' ? 'WhatsApp' : 'AI (LLM)'}</strong> baru saja ditempel.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleConvertLastPaste}
                className="px-2.5 py-1 rounded bg-blue-600 text-white font-semibold hover:bg-blue-500"
              >
                Rapikan ke Markdown
              </button>
              <button
                type="button"
                onClick={() => setPasteHint(null)}
                className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                Abaikan
              </button>
            </div>
          </div>
        )}

        {editorTab === 'write' ? (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files?.length) {
                handleImageFiles(e.dataTransfer.files);
              }
            }}
          >
            <textarea
              ref={textareaRef}
              value={contentMd}
              onChange={(e) => setContentMd(e.target.value)}
              onPaste={handleTextareaPaste}
              rows={18}
              placeholder="Tulis catatan Markdown di sini... Anda dapat langsung Ctrl+V gambar (otomatis dikompres ke WebP), paste dari WhatsApp/AI, atau blok teks rahasia lalu klik tombol 'Kunci Bagian (Gembok)'."
              className="w-full p-4 sm:p-5 text-sm font-mono leading-relaxed bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 focus:outline-none resize-y min-h-[380px]"
            />
            <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              <span>Tip: Tarik &amp; lepas gambar atau tekan Ctrl+V untuk kompresi WebP otomatis</span>
              <span>
                {countLockedBlocks(contentMd)} blok terkunci · Estimasi {calculateReadingTime(contentMd)} menit baca
              </span>
            </div>
          </div>
        ) : (
          <div className="p-5 sm:p-8 bg-white dark:bg-[#0B1120] min-h-[380px]">
            {!contentMd.trim() ? (
              <p className="text-sm text-slate-400">Belum ada konten untuk dipratinjau.</p>
            ) : (
              <div className="space-y-2 max-w-3xl">
                {previewSegments.map((seg, idx) =>
                  seg.type === 'locked' && seg.lockedBlock ? (
                    <LockedBlockCard key={`${seg.lockedBlock.id}-${idx}`} block={seg.lockedBlock} />
                  ) : (
                    <div
                      key={`prev-${idx}`}
                      className="devlog-prose"
                      dangerouslySetInnerHTML={{ __html: renderSafeMarkdownHtml(seg.content) }}
                    />
                  )
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal Sisipkan Blok Gembok (AES-GCM) */}
      {lockModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-amber-600" />
                <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
                  Enkripsi Bagian Rahasia (AES-GCM 256-bit)
                </h3>
              </div>
              <button type="button" onClick={() => setLockModalOpen(false)} aria-label="Tutup">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Label / Petunjuk Kartu Gembok (Tampil Publik)
              </label>
              <input
                type="text"
                value={lockHintLabel}
                onChange={(e) => setLockHintLabel(e.target.value)}
                placeholder="Misal: API Key Production Server"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Konten Rahasia yang Akan Dienkripsi (Mendukung Markdown)
              </label>
              <textarea
                rows={5}
                value={lockPlainText}
                onChange={(e) => setLockPlainText(e.target.value)}
                placeholder="Tempel API key, kredensial SSH, atau catatan privat di sini..."
                className="w-full p-3 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Password Pembuka Gembok (Minimal 4 karakter — hanya Anda yang tahu)
              </label>
              <input
                type="password"
                value={lockPassword}
                onChange={(e) => setLockPassword(e.target.value)}
                placeholder="Masukkan password gembok..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLockModalOpen(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={encrypting}
                onClick={handleInsertEncryptedBlock}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-500 disabled:opacity-60"
              >
                {encrypting ? 'Mengenkripsi...' : 'Enkripsi & Sisipkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fallback Paste Modal (WhatsApp / AI) */}
      {pasteModalMode && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
                {pasteModalMode === 'whatsapp'
                  ? 'Konversi Teks WhatsApp ke Markdown'
                  : 'Rapikan Output AI (Gemini / ChatGPT / Grok)'}
              </h3>
              <button type="button" onClick={() => setPasteModalMode(null)} aria-label="Tutup">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <textarea
              rows={8}
              value={pasteModalText}
              onChange={(e) => setPasteModalText(e.target.value)}
              placeholder={
                pasteModalMode === 'whatsapp'
                  ? 'Tempel teks dari WhatsApp (*tebal*, _miring_, ~coret~) di sini...'
                  : 'Tempel jawaban dari Gemini, ChatGPT, atau Grok di sini...'
              }
              className="w-full p-3 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPasteModalMode(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleApplyPasteModal}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-blue-600"
              >
                Konversi &amp; Sisipkan
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
