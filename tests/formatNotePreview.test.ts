/**
 * Regression tests for note preview formatting.
 * Verifies clean stripping of markdown headers, list bullets, bold/italic,
 * code blocks, inline code, math, and word-boundary truncation without stray punctuation.
 */
import test from 'node:test';
import assert from 'node:assert';
import { formatNotePreview } from '../src/lib/formatNotePreview.ts';

test('1. Empty or whitespace-only content returns empty string', () => {
  assert.strictEqual(formatNotePreview(''), '');
  assert.strictEqual(formatNotePreview('   \n\t  '), '');
});

test('2. Strips markdown headings cleanly without leaving "#" characters', () => {
  const input = '# Cellular Respiration\n## Main Stages\n### Glycolysis\nOccurs in the cytosol.';
  const preview = formatNotePreview(input);
  assert.strictEqual(preview, 'Cellular Respiration Main Stages Glycolysis Occurs in the cytosol.');
  assert.strictEqual(preview.includes('#'), false);
});

test('3. Strips list markers (bullet and numbered) without duplicating dots', () => {
  const input = '- First point\n* Second point\n+ Third point\n1. Fourth point\n2. Fifth point';
  const preview = formatNotePreview(input);
  assert.strictEqual(preview, 'First point Second point Third point Fourth point Fifth point');
  assert.strictEqual(preview.includes('-'), false);
  assert.strictEqual(preview.includes('*'), false);
  assert.strictEqual(preview.includes('·'), false);
});

test('4. Strips bold and italic formatting characters', () => {
  const input = 'This is **bold** text and this is *italic* and __underline bold__ and _emphasis_.';
  const preview = formatNotePreview(input);
  assert.strictEqual(preview, 'This is bold text and this is italic and underline bold and emphasis.');
  assert.strictEqual(preview.includes('*'), false);
  assert.strictEqual(preview.includes('_'), false);
});

test('5. Strips fenced code blocks completely and preserves inline code text', () => {
  const input = 'Here is code:\n```python\ndef solve():\n    return 42\n```\nAnd inline `calculateTotal(items)` works.';
  const preview = formatNotePreview(input);
  assert.strictEqual(preview, 'Here is code: And inline calculateTotal(items) works.');
  assert.strictEqual(preview.includes('```'), false);
  assert.strictEqual(preview.includes('`'), false);
});

test('6. Strips inline mathematical expressions', () => {
  const input = 'The de Broglie hypothesis relates wavelength $\\lambda = h / p$ to momentum.';
  const preview = formatNotePreview(input);
  assert.strictEqual(preview, 'The de Broglie hypothesis relates wavelength \\lambda = h / p to momentum.');
  assert.strictEqual(preview.includes('$'), false);
});

test('7. Strips markdown links to clean label text', () => {
  const input = 'Read the [Biology Notes](https://example.com/bio) for details.';
  const preview = formatNotePreview(input);
  assert.strictEqual(preview, 'Read the Biology Notes for details.');
  assert.strictEqual(preview.includes('https://'), false);
});

test('8. Strips blockquotes cleanly', () => {
  const input = '> Energy cannot be created or destroyed.\nFirst law of thermodynamics.';
  const preview = formatNotePreview(input);
  assert.strictEqual(preview, 'Energy cannot be created or destroyed. First law of thermodynamics.');
  assert.strictEqual(preview.includes('>'), false);
});

test('9. Truncates at word boundary with ellipsis without trailing comma or dash', () => {
  const input = 'Cellular respiration is the metabolic process where cells convert nutrients into adenosine triphosphate, which powers vital biochemical reactions across living organisms.';
  const preview = formatNotePreview(input, 60);
  assert.strictEqual(preview.endsWith('…'), true);
  assert.strictEqual(preview.length <= 61, true);
  // Must not end with ",…" or "-…"
  assert.strictEqual(/[,;\- ]…$/.test(preview), false);
});

test('10. Short notes are not truncated with ellipsis', () => {
  const input = 'Short academic definition.';
  const preview = formatNotePreview(input, 100);
  assert.strictEqual(preview, 'Short academic definition.');
  assert.strictEqual(preview.endsWith('…'), false);
});
