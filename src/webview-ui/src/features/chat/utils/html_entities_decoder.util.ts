/**
 * ------------------------------------------------------------------
 * HTML Entities Decoder
 * ------------------------------------------------------------------
 * Giải mã các HTML entity phổ biến trong chuỗi thành ký tự gốc.
 *
 * Main functions:
 * - decodeHtmlEntities() : Giải mã < > " ' ' &
 * ------------------------------------------------------------------
 */

// ─── Functions ──────────────────────────────────────────────────────────
const decodeHtmlEntities = (text: string): string => {
  if (!text) return '';
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&'); // &amp; decode cuối cùng để tránh double unescaping
};

const escapeXmlText = (text: string): string =>
  text.replace(/&/g, '&').replace(/</g, '<').replace(/>/g, '>');

export { decodeHtmlEntities, escapeXmlText };
