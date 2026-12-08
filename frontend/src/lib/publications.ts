export const PUBLICATION_CATEGORIES = [
  "Notícias gerais",
  "Ação educativa",
  "Educação permanente",
  "Outro",
] as const;

const HTML_TAG_REGEX = /<(p|h[1-6]|ul|ol|li|blockquote|strong|em|u|s|span|mark|a|br)\b/i;

export function isRichHtml(text: string): boolean {
  return HTML_TAG_REGEX.test(text || "");
}

export function stripHtmlAndMarkers(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .replace(/\[\[imagem:\d+\]\]/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Converts legacy plain-text publications (using \n\n paragraphs) into safe HTML
 * so they load cleanly in TipTap without losing formatting or [[imagem:N]] markers.
 */
export function plainTextToEditorHtml(text: string): string {
  if (!text) return "";
  if (isRichHtml(text)) return text;

  const paragraphs = text.split(/\n{2,}/);
  return paragraphs
    .map((block) => {
      const escaped = escapeHtml(block.trim()).replace(/\n/g, "<br>");
      return escaped ? `<p>${escaped}</p>` : "";
    })
    .filter(Boolean)
    .join("");
}
