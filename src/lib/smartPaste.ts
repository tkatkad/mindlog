/**
 * Smart Paste Formatter — Mengonversi teks hasil copy-paste dari WhatsApp maupun
 * asisten AI (Gemini, ChatGPT, Grok, Claude) menjadi Markdown bersih.
 */

export type PasteSourceHint = 'whatsapp' | 'ai' | 'plain';

export function detectPasteSource(text: string): PasteSourceHint {
  if (!text) return 'plain';

  const hasWaTimestamp = /^\[\d{1,2}[:.]\d{2}(?:,\s*\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)?\]\s+[^:]+:/m.test(
    text
  );
  const hasWaFormatting =
    /(?:^|\s)\*[^\s*][^*\n]*?\*(?=\s|$|[.,!?;:])/m.test(text) ||
    /(?:^|\s)_[^\s_][^_\n]*?_(?=\s|$|[.,!?;:])/m.test(text) ||
    /(?:^|\s)~[^\s~][^~\n]*?~(?=\s|$|[.,!?;:])/m.test(text);

  const hasCodeFence = /```[\s\S]*?```/.test(text);
  const hasMarkdownTable = /^\|.+\|\s*\n\|[\s:|-]+\|/m.test(text);
  const hasMarkdownHeading = /^#{1,4}\s+.+/m.test(text);
  const hasZeroWidth = /[\u200B-\u200D\uFEFF]/.test(text);

  if (hasWaTimestamp || (hasWaFormatting && !hasCodeFence && !hasMarkdownHeading)) {
    return 'whatsapp';
  }
  if (hasCodeFence || hasMarkdownTable || hasMarkdownHeading || hasZeroWidth) {
    return 'ai';
  }
  return 'plain';
}

/**
 * Mengonversi format WhatsApp (*bold*, _italic_, ~strike~, `mono`) menjadi Markdown standar.
 * Menjaga blok kode ```...``` dan URL agar tidak rusak.
 */
export function formatWhatsAppToMarkdown(raw: string): string {
  // Normalisasi line endings & hapus zero-width chars
  let text = raw.replace(/\r\n/g, '\n').replace(/[\u200B-\u200D\uFEFF]/g, '');

  // Ekstrak sementara code block agar tidak tersentuh regex WA
  const codePlaceholders: string[] = [];
  text = text.replace(/```[\s\S]*?```|`[^`\n]+`/g, (match) => {
    const idx = codePlaceholders.length;
    codePlaceholders.push(match);
    return `\u0000CODE_${idx}\u0000`;
  });

  // Ekstrak sementara URL agar underscore/tanda di URL aman
  const urlPlaceholders: string[] = [];
  text = text.replace(/https?:\/\/[^\s)>\]]+/g, (match) => {
    const idx = urlPlaceholders.length;
    urlPlaceholders.push(match);
    return `\u0000URL_${idx}\u0000`;
  });

  // Bersihkan prefix timestamp forward WhatsApp bila ada: "[14:20, 08/12/2026] Nama: pesan"
  text = text.replace(/^\[\d{1,2}[:.]\d{2}(?:,\s*\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)?\]\s+[^:\n]{1,40}:\s*/gm, '');

  // Konversi bullet unicode WhatsApp (•, ▪, ▸) menjadi "- "
  text = text.replace(/^[ \t]*[•▪▸◦]\s+/gm, '- ');

  // Konversi *bold* WA (bukan **bold** yang sudah Markdown) -> **bold**
  text = text.replace(/(^|[\s(>])\*([^*\n]+?)\*(?=$|[\s.,!?;:)<])/gm, '$1**$2**');

  // Konversi _italic_ WA -> *italic*
  text = text.replace(/(^|[\s(>])_([^_\n]+?)_(?=$|[\s.,!?;:)<])/gm, '$1*$2*');

  // Konversi ~strikethrough~ WA -> ~~strikethrough~~
  text = text.replace(/(^|[\s(>])~([^~\n]+?)~(?=$|[\s.,!?;:)<])/gm, '$1~~$2~~');

  // Rapikan spasi berlebih & baris baru > 2 menjadi maksimal 2 newline
  text = text.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();

  // Kembalikan URL dan code block
  text = text.replace(/\u0000URL_(\d+)\u0000/g, (_, idx) => urlPlaceholders[Number(idx)] ?? '');
  text = text.replace(/\u0000CODE_(\d+)\u0000/g, (_, idx) => codePlaceholders[Number(idx)] ?? '');

  return text;
}

/**
 * Merapikan output hasil salin-tempel dari Gemini, ChatGPT, Grok, atau Claude:
 * - Menghapus karakter tak terlihat (\u200B, \uFEFF) dan non-breaking spaces
 * - Memastikan fenced code blocks memiliki penutup dan spasi yang rapi
 * - Mengonversi bullet simbol (•) menjadi list Markdown `- `
 * - Merapikan spacing heading, tabel Markdown, dan blockquote
 */
export function formatAiToMarkdown(raw: string): string {
  let text = raw
    .replace(/\r\n/g, '\n')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ');

  // Pisahkan baris-baris untuk merapikan di luar code fence saja
  const lines = text.split('\n');
  const out: string[] = [];
  let inCodeBlock = false;

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];

    // Deteksi fence pembuka/penutup
    const fenceMatch = line.match(/^\s*```(.*)$/);
    if (fenceMatch) {
      if (!inCodeBlock) {
        inCodeBlock = true;
        const lang = fenceMatch[1].trim().toLowerCase().replace(/^copy\s+code\s*/i, '');
        // Pastikan ada baris kosong sebelum code fence jika baris sebelumnya bukan kosong
        if (out.length > 0 && out[out.length - 1].trim() !== '') {
          out.push('');
        }
        out.push('```' + lang);
      } else {
        inCodeBlock = false;
        out.push('```');
      }
      continue;
    }

    if (inCodeBlock) {
      out.push(line);
      continue;
    }

    // Hapus label UI "Copy code" / "Salin kode" yang kadang ikut ter-copy dari web LLM
    if (/^(copy code|salin kode|plaintext|bash|typescript|javascript|python|sql|json)$/i.test(line.trim())) {
      const nextLine = lines[i + 1] ?? '';
      if (nextLine.trim().startsWith('```')) {
        continue;
      }
    }

    // Normalisasi bullet unicode menjadi list markdown
    line = line.replace(/^(\s*)[•▪▸◦]\s+/, '$1- ');

    // Rapikan heading yang tidak memiliki spasi setelah # (kecuali tagar biasa)
    line = line.replace(/^(#{1,6})([^\s#])/, '$1 $2');

    // Bersihkan trailing whitespace
    line = line.replace(/[ \t]+$/, '');

    // Pastikan ada baris kosong sebelum heading jika sebelumnya teks padat
    if (/^#{1,6}\s+/.test(line) && out.length > 0 && out[out.length - 1].trim() !== '') {
      out.push('');
    }

    out.push(line);
  }

  // Jika ada code block yang lupa tertutup saat copy terpotong, tutup otomatis
  if (inCodeBlock) {
    out.push('```');
  }

  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
