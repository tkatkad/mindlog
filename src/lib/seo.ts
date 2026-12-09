import type { DevLogConfig, Note } from '../types/note';
import { getOgLocale, getShortLangCode, isEnglishLang, normalizeSiteLanguage } from './i18n';
import { extractPublicExcerpt } from './markdown';

function setMetaTag(selector: string, attrName: 'name' | 'property', attrValue: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setLinkTag(rel: string, href: string) {
  let el = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function syncHreflangTags(shortLang: 'id' | 'en', canonicalUrl: string, enabled: boolean) {
  const existing = document.querySelectorAll<HTMLLinkElement>('link[data-mindlog-hreflang="1"]');
  existing.forEach((el) => el.remove());

  if (!enabled) return;

  const entries: Array<{ hreflang: string; href: string }> = [
    { hreflang: shortLang, href: canonicalUrl },
    { hreflang: 'x-default', href: canonicalUrl },
  ];

  for (const item of entries) {
    const link = document.createElement('link');
    link.rel = 'alternate';
    link.hreflang = item.hreflang;
    link.href = item.href;
    link.setAttribute('data-mindlog-hreflang', '1');
    document.head.appendChild(link);
  }
}

export function buildNotePublicUrl(baseUrl: string, slug: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return `${cleanBase}/?note=${encodeURIComponent(slug)}`;
}

export type SeoViewType =
  | 'home'
  | 'note'
  | 'admin'
  | 'guide'
  | 'seo'
  | 'tags'
  | 'about'
  | 'privacy'
  | 'terms'
  | 'disclaimer'
  | 'contact';

/**
 * Memperbarui <html lang>, hreflang, <title>, meta description, meta robots,
 * OpenGraph (termasuk og:locale), Canonical, dan menyuntikkan <script type="application/ld+json">.
 * Menjamin blok :::locked::: TIDAK PERNAH bocor ke metadata publik.
 */
export function applyAutoSeo(
  config: DevLogConfig,
  options: { note?: Note | null; view?: SeoViewType }
): Record<string, unknown> {
  const baseUrl = config.site.baseUrl || window.location.origin;
  const siteTitle = config.site.title || 'Mind Log';
  const siteDesc = config.site.description;
  const resolvedLang = normalizeSiteLanguage(config.site.language);
  const shortLang = getShortLangCode(resolvedLang);
  const ogLocale = getOgLocale(resolvedLang);
  const en = isEnglishLang(resolvedLang);

  document.documentElement.lang = shortLang;

  const isAdmin = options.view === 'admin';
  const note = options.note;

  let pageTitle = en
    ? `${siteTitle} – Encrypted & SEO-Ready Developer Notes`
    : `${siteTitle} – Catatan Developer Terenkripsi & Ramah SEO`;
  let description = siteDesc;
  let canonicalUrl = baseUrl + '/';
  let robotsContent = 'index, follow';
  let ogType = 'website';
  let schemaType: 'Blog' | 'TechArticle' | 'AboutPage' | 'ContactPage' | 'WebPage' = 'Blog';

  if (isAdmin) {
    pageTitle = `Editor Room | ${siteTitle}`;
    robotsContent = 'noindex, nofollow';
    canonicalUrl = `${baseUrl}/?admin=1`;
  } else if (options.view === 'guide') {
    pageTitle = en
      ? `Deployment Guide & Architecture | ${siteTitle}`
      : `Panduan Instalasi & Arsitektur | ${siteTitle}`;
    description = en
      ? `Step-by-step guide to deploy ${siteTitle} to GitHub Pages, Cloudflare Pages, and Cloudflare D1.`
      : `Panduan lengkap deploy ${siteTitle} ke GitHub Pages, Cloudflare Pages, dan Cloudflare D1.`;
    canonicalUrl = `${baseUrl}/?view=guide`;
    schemaType = 'WebPage';
  } else if (options.view === 'seo') {
    pageTitle = en
      ? `Sitemap & JSON-LD Inspector | ${siteTitle}`
      : `Generator Sitemap & SEO Inspector | ${siteTitle}`;
    description = en
      ? `Inspect live JSON-LD TechArticle schema, hreflang tags, and sitemap.xml output for ${siteTitle}.`
      : `Inspeksi JSON-LD TechArticle, tag hreflang, dan generator sitemap.xml otomatis untuk Googlebot di ${siteTitle}.`;
    canonicalUrl = `${baseUrl}/?view=seo`;
    schemaType = 'WebPage';
  } else if (options.view === 'tags') {
    pageTitle = en ? `Tag Archive | ${siteTitle}` : `Arsip Tag | ${siteTitle}`;
    description = en
      ? `Browse all ${siteTitle} technical notes organized by topic and tags.`
      : `Jelajahi seluruh catatan ${siteTitle} yang dikelompokkan berdasarkan topik dan tag.`;
    canonicalUrl = `${baseUrl}/?view=tags`;
    schemaType = 'WebPage';
  } else if (options.view === 'about') {
    pageTitle = en ? `About Us | ${siteTitle}` : `Tentang Kami | ${siteTitle}`;
    description = config.adsense.aboutBio.slice(0, 158);
    canonicalUrl = `${baseUrl}/?view=about`;
    schemaType = 'AboutPage';
  } else if (options.view === 'privacy') {
    pageTitle = en ? `Privacy Policy | ${siteTitle}` : `Kebijakan Privasi | ${siteTitle}`;
    description = en
      ? `Privacy Policy, cookie usage, local browser storage, and Google AdSense transparency on ${siteTitle}.`
      : `Kebijakan Privasi, penggunaan cookie, penyimpanan lokal, dan transparansi periklanan Google AdSense di ${siteTitle}.`;
    canonicalUrl = `${baseUrl}/?view=privacy`;
    schemaType = 'WebPage';
  } else if (options.view === 'terms') {
    pageTitle = en ? `Terms & Conditions | ${siteTitle}` : `Syarat & Ketentuan | ${siteTitle}`;
    description = en
      ? `Terms and conditions governing content, code snippets, and use of ${siteTitle}.`
      : `Syarat dan ketentuan penggunaan konten, cuplikan kode, serta layanan situs ${siteTitle}.`;
    canonicalUrl = `${baseUrl}/?view=terms`;
    schemaType = 'WebPage';
  } else if (options.view === 'disclaimer') {
    pageTitle = `Disclaimer | ${siteTitle}`;
    description = en
      ? `Technical information disclaimer, code usage responsibility, and external link transparency on ${siteTitle}.`
      : `Penyangkalan informasi teknis, tanggung jawab penggunaan kode, dan transparansi tautan pada ${siteTitle}.`;
    canonicalUrl = `${baseUrl}/?view=disclaimer`;
    schemaType = 'WebPage';
  } else if (options.view === 'contact') {
    pageTitle = en ? `Contact Us | ${siteTitle}` : `Hubungi Kami | ${siteTitle}`;
    description = en
      ? `Official contact channels, publisher details, and correspondence information for ${siteTitle}.`
      : `Informasi kontak resmi, lokasi, dan saluran korespondensi pengelola ${siteTitle}.`;
    canonicalUrl = `${baseUrl}/?view=contact`;
    schemaType = 'ContactPage';
  } else if (note) {
    pageTitle = `${note.title} | ${siteTitle}`;
    description = note.summary?.trim() || extractPublicExcerpt(note.contentMd, 158) || siteDesc;
    canonicalUrl = buildNotePublicUrl(baseUrl, note.slug);
    ogType = 'article';
    robotsContent = note.status === 'published' ? 'index, follow' : 'noindex, nofollow';
    schemaType = 'TechArticle';
  }

  document.title = pageTitle;
  setMetaTag('meta[name="description"]', 'name', 'description', description);
  setMetaTag('meta[name="robots"]', 'name', 'robots', robotsContent);
  setMetaTag('meta[property="og:type"]', 'property', 'og:type', ogType);
  setMetaTag('meta[property="og:locale"]', 'property', 'og:locale', ogLocale);
  setMetaTag('meta[property="og:site_name"]', 'property', 'og:site_name', siteTitle);
  setMetaTag('meta[property="og:title"]', 'property', 'og:title', pageTitle);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  setMetaTag('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
  setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', pageTitle);
  setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  setLinkTag('canonical', canonicalUrl);
  syncHreflangTags(shortLang, canonicalUrl, robotsContent === 'index, follow');

  const jsonLd: Record<string, unknown> = note
    ? {
        '@context': 'https://schema.org',
        '@type': 'TechArticle',
        headline: note.title,
        description,
        url: canonicalUrl,
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': canonicalUrl,
        },
        datePublished: note.createdAt,
        dateModified: note.updatedAt,
        inLanguage: resolvedLang,
        author: {
          '@type': 'Person',
          name: note.author || config.site.author || 'Developer Owner',
        },
        publisher: {
          '@type': 'Organization',
          name: siteTitle,
        },
        keywords: note.tags.join(', '),
        isAccessibleForFree: true,
      }
    : {
        '@context': 'https://schema.org',
        '@type': schemaType,
        name: pageTitle,
        description,
        url: canonicalUrl,
        inLanguage: resolvedLang,
        author: {
          '@type': 'Person',
          name: config.site.author || 'Developer Owner',
        },
        publisher: {
          '@type': 'Organization',
          name: siteTitle,
        },
      };

  let ldScript = document.getElementById('devlog-jsonld') as HTMLScriptElement | null;
  if (!ldScript) {
    ldScript = document.createElement('script');
    ldScript.id = 'devlog-jsonld';
    ldScript.type = 'application/ld+json';
    document.head.appendChild(ldScript);
  }
  ldScript.textContent = JSON.stringify(jsonLd, null, 2);

  return jsonLd;
}

export function generateSitemapXml(notes: Note[], baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const published = notes.filter((n) => n.status === 'published');
  const today = new Date().toISOString().split('T')[0];

  const staticPages = [
    { loc: `${cleanBase}/`, changefreq: 'daily', priority: '1.0' },
    { loc: `${cleanBase}/?view=about`, changefreq: 'monthly', priority: '0.6' },
    { loc: `${cleanBase}/?view=privacy`, changefreq: 'monthly', priority: '0.5' },
    { loc: `${cleanBase}/?view=terms`, changefreq: 'monthly', priority: '0.5' },
    { loc: `${cleanBase}/?view=disclaimer`, changefreq: 'monthly', priority: '0.5' },
    { loc: `${cleanBase}/?view=contact`, changefreq: 'monthly', priority: '0.6' },
  ];

  const urls = [
    ...staticPages.map(
      (p) =>
        `  <url>\n    <loc>${escapeXml(p.loc)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>`
    ),
    ...published.map((n) => {
      const lastmod = (n.updatedAt || today).split('T')[0];
      const loc = buildNotePublicUrl(cleanBase, n.slug);
      return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`;
    }),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

export function generateRobotsTxt(baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return `User-agent: *\nAllow: /\nDisallow: /?admin=1\n\nSitemap: ${cleanBase}/sitemap.xml\n`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
