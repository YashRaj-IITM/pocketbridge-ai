/**
 * Formats note content into a clean, readable text preview.
 * Strips raw markdown syntax (headers, bullets, bold/italic, code blocks, math)
 * and truncates cleanly without breaking words or leaving stray punctuation.
 */
export function formatNotePreview(content: string, maxLength = 140): string {
  if (!content || !content.trim()) return '';

  let text = content;

  // 1. Remove fenced code blocks (```...```)
  text = text.replace(/```[\s\S]*?```/g, ' ');

  // 2. Remove inline code (`...`)
  text = text.replace(/`([^`]+)`/g, '$1');

  // 3. Remove markdown headers (# Title, ## Subtitle)
  text = text.replace(/^#{1,6}\s+/gm, '');

  // 4. Remove blockquotes (> text)
  text = text.replace(/^>\s+/gm, '');

  // 5. Remove unordered and ordered list markers (- item, * item, + item, 1. item)
  text = text.replace(/^[\s]*[-*+]\s+/gm, '');
  text = text.replace(/^[\s]*\d+\.\s+/gm, '');

  // 6. Remove bold and italic markers (**bold**, *italic*, __bold__, _italic_)
  text = text.replace(/(\*\*|__)(.*?)\1/g, '$2');
  text = text.replace(/(\*|_)(.*?)\1/g, '$2');

  // 7. Remove markdown links ([text](url)) -> text
  text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

  // 8. Remove inline math ($...$)
  text = text.replace(/\$([^$]+)\$/g, '$1');

  // 9. Normalize multiple newlines, tabs, and spaces to a single space
  text = text.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();

  if (text.length <= maxLength) return text;

  // Truncate at word boundary
  const sub = text.slice(0, maxLength);
  const lastSpace = sub.lastIndexOf(' ');
  const cleanSub = lastSpace > 40 ? sub.slice(0, lastSpace) : sub;

  // Strip trailing punctuation like comma or semicolon before appending ellipsis
  const trimmed = cleanSub.replace(/[,;:. -]+$/, '');
  return `${trimmed}…`;
}
