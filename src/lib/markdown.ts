import DOMPurify from 'dompurify';
import { marked } from 'marked';
import type { ContentSegment, LockedBlock, Note, NoteStatus } from '../types/note';

// Konfigurasi marked agar aman dan mendukung GFM (tabel, strikethrough, task list)
marked.setOptions({
  gfm: true,
  breaks: true,
});

const LOCKED_BLOCK_REGEX = /:::locked(?:\{([^}]*)\})?\s*\n([\s\S]*?)\n:::/g;

function parseBlockAttributes(attrString: string | undefined): { id: string; hint: string } {
  const result = {
    id: `sec-${Math.random().toString(36).slice(2, 8)}`,
    hint: 'Konten Terenkripsi',
  };
  if (!attrString) return result;

  const idMatch = attrString.match(/id="([^"]*)"/);
  const hintMatch = attrString.match(/hint="([^"]*)"/);

  if (idMatch?.[1]) result.id = idMatch[1];
  if (hintMatch?.[1]) result.hint = hintMatch[1];
  return result;
}

/**
 * Memisahkan Markdown menjadi segmen publik (`markdown`) dan segmen terenkripsi (`locked`).
 * Memastikan blok terenkripsi TIDAK PERNAH diproses sebagai HTML biasa atau masuk ke SEO/JSON-LD.
 */
export function splitContentSegments(contentMd: string): ContentSegment[] {
  const normalized = contentMd.replace(/\r\n/g, '\n');
  const segments: ContentSegment[] = [];
  let lastIndex = 0;

  LOCKED_BLOCK_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = LOCKED_BLOCK_REGEX.exec(normalized)) !== null) {
    const start = match.index;
    if (start > lastIndex) {
      const mdPart = normalized.slice(lastIndex, start).trim();
      if (mdPart) {
        segments.push({ type: 'markdown', content: mdPart });
      }
    }

    const attrs = parseBlockAttributes(match[1]);
    const payload = match[2].trim();
    const block: LockedBlock = {
      id: attrs.id,
      hint: attrs.hint,
      payload,
      rawBlock: match[0],
    };
    segments.push({
      type: 'locked',
      content: payload,
      lockedBlock: block,
    });

    lastIndex = LOCKED_BLOCK_REGEX.lastIndex;
  }

  if (lastIndex < normalized.length) {
    const tail = normalized.slice(lastIndex).trim();
    if (tail) {
      segments.push({ type: 'markdown', content: tail });
    }
  }

  return segments;
}

export function countLockedBlocks(contentMd: string): number {
  return splitContentSegments(contentMd).filter((s) => s.type === 'locked').length;
}

export function buildLockedBlockMarkup(id: string, hint: string, encryptedPayload: string): string {
  const safeHint = hint.replace(/"/g, "'").trim() || 'Bagian Terenkripsi';
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '') || `sec-${Date.now().toString(36)}`;
  return `:::locked{id="${safeHint ? safeId : 'sec'}" hint="${safeHint}" v="1"}\n${encryptedPayload}\n:::`;
}

/**
 * Merender Markdown menjadi HTML yang sudah disanitasi ketat oleh DOMPurify.
 */
export function renderSafeMarkdownHtml(markdownText: string): string {
  const rawHtml = marked.parse(markdownText, { async: false }) as string;
  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel):|[^a-z]|[a-z+.-]+(?:[^a-z+.-:]|$)|data:image\/(?:webp|png|jpeg|gif);base64,)/i,
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
  });
}

/**
 * Menghasilkan ringkasan teks polos HANYA dari bagian publik (blok terenkripsi dibuang total).
 */
export function extractPublicExcerpt(contentMd: string, maxLength = 158): string {
  const publicParts = splitContentSegments(contentMd)
    .filter((seg) => seg.type === 'markdown')
    .map((seg) => seg.content)
    .join(' ');

  const plain = publicParts
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength - 1).trim()}…`;
}

export function calculateReadingTime(contentMd: string): number {
  const publicText = extractPublicExcerpt(contentMd, 50_000);
  const words = publicText.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}

/**
 * Parser & Serializer Markdown + YAML Frontmatter untuk Mode A (GitHub Repo Only)
 */
export function parseMarkdownWithFrontmatter(rawFile: string, fallbackSlug = ''): Note {
  const normalized = rawFile.replace(/\r\n/g, '\n');
  const fmMatch = normalized.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);

  const meta: Record<string, string> = {};
  let tags: string[] = [];
  let body = normalized;

  if (fmMatch) {
    const fmLines = fmMatch[1].split('\n');
    body = fmMatch[2].trim();

    for (const line of fmLines) {
      const kv = line.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
      if (!kv) continue;
      const key = kv[1];
      let val = kv[2].trim();

      if (key === 'tags') {
        if (val.startsWith('[') && val.endsWith(']')) {
          tags = val
            .slice(1, -1)
            .split(',')
            .map((t) => t.trim().replace(/^["']|["']$/g, ''))
            .filter(Boolean);
        } else {
          tags = val
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean);
        }
        continue;
      }

      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1).replace(/\\"/g, '"');
      }
      meta[key] = val;
    }
  }

  const title = meta.title || fallbackSlug || 'Catatan Tanpa Judul';
  const slug = meta.slug || fallbackSlug || slugifyTitle(title);
  const status: NoteStatus = meta.status === 'draft' ? 'draft' : 'published';
  const lockedCount = countLockedBlocks(body);
  const now = new Date().toISOString();

  return {
    id: meta.id || slug,
    slug,
    title,
    summary: meta.summary || extractPublicExcerpt(body),
    contentMd: body,
    tags,
    status,
    hasLockedBlocks: lockedCount > 0,
    lockedCount,
    coverImage: meta.coverImage || undefined,
    author: meta.author || 'Developer Owner',
    readingTimeMin: Number(meta.readingTimeMin) || calculateReadingTime(body),
    createdAt: meta.createdAt || now,
    updatedAt: meta.updatedAt || now,
  };
}

export function serializeNoteToMarkdown(note: Note): string {
  const esc = (s: string) => s.replace(/"/g, '\\"').replace(/\n/g, ' ');
  const tagsYaml = note.tags.map((t) => `"${esc(t)}"`).join(', ');
  const lockedCount = countLockedBlocks(note.contentMd);
  const summary = note.summary?.trim() || extractPublicExcerpt(note.contentMd);

  const lines = [
    '---',
    `id: "${esc(note.id || note.slug)}"`,
    `title: "${esc(note.title)}"`,
    `slug: "${esc(note.slug)}"`,
    `summary: "${esc(summary)}"`,
    `tags: [${tagsYaml}]`,
    `status: "${note.status}"`,
    `hasLockedBlocks: ${lockedCount > 0}`,
    `author: "${esc(note.author || 'Developer Owner')}"`,
    `readingTimeMin: ${calculateReadingTime(note.contentMd)}`,
    `createdAt: "${note.createdAt}"`,
    `updatedAt: "${note.updatedAt}"`,
  ];

  if (note.coverImage) {
    lines.push(`coverImage: "${esc(note.coverImage)}"`);
  }

  lines.push('---', '', note.contentMd.trim(), '');
  return lines.join('\n');
}
