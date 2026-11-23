/**
 * Unit tests for flashcardParser.
 * Runs directly with Node's native test runner (node --test) with zero external dependencies.
 */
import test from 'node:test';
import assert from 'node:assert';
import {
  parseFlashcards,
  parseFixedFieldFlashcards,
  stripTrailingCommas,
  escapeControlCharactersInStrings,
  FlashcardParseError,
  FLASHCARD_COUNT,
} from '../src/lib/flashcardParser.ts';

const SAMPLE_5_CARDS = [
  { question: 'What is photosynthesis?', answer: 'The process by which plants convert sunlight into energy.' },
  { question: 'What is chlorophyll?', answer: 'The green pigment in plants that absorbs light.' },
  { question: 'Where does photosynthesis occur?', answer: 'In the chloroplasts of plant cells.' },
  { question: 'What are the products of photosynthesis?', answer: 'Glucose and oxygen.' },
  { question: 'What are the reactants?', answer: 'Carbon dioxide, water, and sunlight.' },
];

test('stripTrailingCommas removes commas before closing brackets without mutating string content', () => {
  const input = '{"cards": [{"q": "one, two, three", "a": "yes, no",},],}';
  const cleaned = stripTrailingCommas(input);
  assert.strictEqual(cleaned, '{"cards": [{"q": "one, two, three", "a": "yes, no" } ] }');
  // Confirm it parses cleanly as JSON now
  const parsed = JSON.parse(cleaned);
  assert.strictEqual(parsed.cards[0].q, 'one, two, three');
  assert.strictEqual(parsed.cards[0].a, 'yes, no');
});

test('parses clean JSON with flashcards wrapper', () => {
  const raw = JSON.stringify({ flashcards: SAMPLE_5_CARDS });
  const cards = parseFlashcards(raw);
  assert.strictEqual(cards.length, FLASHCARD_COUNT);
  assert.strictEqual(cards[0].question, 'What is photosynthesis?');
  assert.strictEqual(cards[4].question, 'What are the reactants?');
});

test('parses clean JSON with bare array', () => {
  const raw = JSON.stringify(SAMPLE_5_CARDS);
  const cards = parseFlashcards(raw);
  assert.strictEqual(cards.length, FLASHCARD_COUNT);
  assert.strictEqual(cards[0].question, 'What is photosynthesis?');
});

test('parses markdown fenced JSON with ```json fences', () => {
  const raw = `\`\`\`json\n${JSON.stringify({ flashcards: SAMPLE_5_CARDS }, null, 2)}\n\`\`\``;
  const cards = parseFlashcards(raw);
  assert.strictEqual(cards.length, FLASHCARD_COUNT);
  assert.strictEqual(cards[1].question, 'What is chlorophyll?');
});

test('parses JSON with prefixed and suffixed prose commentary', () => {
  const raw = `Here are 5 study flashcards created from your notes:\n\n\`\`\`json\n${JSON.stringify({ flashcards: SAMPLE_5_CARDS })}\n\`\`\`\n\nHope this helps you prepare for your exam!`;
  const cards = parseFlashcards(raw);
  assert.strictEqual(cards.length, FLASHCARD_COUNT);
  assert.strictEqual(cards[2].question, 'Where does photosynthesis occur?');
});

test('parses JSON with trailing commas outside strings', () => {
  const raw = `{
    "flashcards": [
      { "question": "Q1?", "answer": "A1.", },
      { "question": "Q2?", "answer": "A2.", },
      { "question": "Q3?", "answer": "A3.", },
      { "question": "Q4?", "answer": "A4.", },
      { "question": "Q5?", "answer": "A5.", },
    ],
  }`;
  const cards = parseFlashcards(raw);
  assert.strictEqual(cards.length, FLASHCARD_COUNT);
  assert.strictEqual(cards[0].answer, 'A1.');
  assert.strictEqual(cards[4].answer, 'A5.');
});

test('preserves commas and punctuation inside strings', () => {
  const cardsWithCommas = [
    { question: 'What are components of DNA, RNA, and ATP?', answer: 'Phosphate, sugar, and nitrogenous base.' },
    { question: 'Is oxygen produced, consumed, or both?', answer: 'Produced during light reactions, yes.' },
    { question: 'State three steps: glycolysis, Krebs cycle, and ETC.', answer: 'Glycolysis, Krebs, and ETC.' },
    { question: 'List colors: red, blue, and green.', answer: 'Red, blue, green.' },
    { question: 'Final check, confirm 1, 2, 3?', answer: 'Confirmed, yes, 1, 2, 3.' },
  ];
  const raw = JSON.stringify({ flashcards: cardsWithCommas });
  const cards = parseFlashcards(raw);
  assert.strictEqual(cards[0].question, 'What are components of DNA, RNA, and ATP?');
  assert.strictEqual(cards[0].answer, 'Phosphate, sugar, and nitrogenous base.');
});

test('handles escaped quotes inside question and answer text', () => {
  const raw = `{
    "flashcards": [
      {"question": "What does \\"RAM\\" stand for?", "answer": "It stands for \\"Random Access Memory\\"."},
      {"question": "Define \\"CPU\\":", "answer": "The \\"Central Processing Unit\\"."},
      {"question": "What is \\"ROM\\"?", "answer": "Read-only memory."},
      {"question": "Define \\"I/O\\":", "answer": "Input and output operations."},
      {"question": "What does \\"OS\\" mean?", "answer": "Operating system."}
    ]
  }`;
  const cards = parseFlashcards(raw);
  assert.strictEqual(cards.length, FLASHCARD_COUNT);
  assert.strictEqual(cards[0].question, 'What does "RAM" stand for?');
  assert.strictEqual(cards[0].answer, 'It stands for "Random Access Memory".');
});

test('rejects malformed / truncated JSON', () => {
  const truncated = '{"flashcards": [{"question": "What is CPU?", "answer": "Central processing unit';
  assert.throws(
    () => parseFlashcards(truncated),
    /The model did not return valid JSON, so no flashcards could be read\./
  );
});

test('rejects wrong card count: 4 cards instead of 5', () => {
  const fourCards = SAMPLE_5_CARDS.slice(0, 4);
  assert.throws(
    () => parseFlashcards(JSON.stringify({ flashcards: fourCards })),
    /The model returned 4 flashcards instead of 5\./
  );
});

test('rejects wrong card count: 6 cards instead of 5', () => {
  const sixCards = [...SAMPLE_5_CARDS, { question: 'Extra Q?', answer: 'Extra A.' }];
  assert.throws(
    () => parseFlashcards(JSON.stringify({ flashcards: sixCards })),
    /The model returned 6 flashcards instead of 5\./
  );
});

test('rejects missing question or answer fields', () => {
  const invalidCard = [
    ...SAMPLE_5_CARDS.slice(0, 2),
    { question: '', answer: 'Valid answer but empty question' },
    ...SAMPLE_5_CARDS.slice(3, 5),
  ];
  assert.throws(
    () => parseFlashcards(JSON.stringify({ flashcards: invalidCard })),
    /Flashcard 3 is missing its question or answer\./
  );
});

test('rejects empty input', () => {
  assert.throws(
    () => parseFlashcards('   '),
    /The model returned an empty response\./
  );
});

test('escapeControlCharactersInStrings escapes literal newlines inside strings while preserving multiline formatting outside', () => {
  const input = '{\n  "question": "Line 1\nLine 2",\n  "answer": "Answer 1\nAnswer 2"\n}';
  const escaped = escapeControlCharactersInStrings(input);
  // Outside strings, newlines and indentation must remain intact
  assert.ok(escaped.startsWith('{\n  "question":'));
  // Inside strings, literal newlines are escaped
  const parsed = JSON.parse(escaped);
  assert.strictEqual(parsed.question, 'Line 1\nLine 2');
  assert.strictEqual(parsed.answer, 'Answer 1\nAnswer 2');
});

test('escapeControlCharactersInStrings escapes literal tabs inside strings', () => {
  const input = '{"question": "Col 1\tCol 2", "answer": "Val 1\tVal 2"}';
  const escaped = escapeControlCharactersInStrings(input);
  const parsed = JSON.parse(escaped);
  assert.strictEqual(parsed.question, 'Col 1\tCol 2');
  assert.strictEqual(parsed.answer, 'Val 1\tVal 2');
});

test('escapeControlCharactersInStrings preserves already-escaped sequences (\\n, \\t, \\", \\\\)', () => {
  const input = '{"text": "Escaped quote: \\"Hello\\", Escaped newline: \\\\n, Escaped slash: \\\\\\\\"}';
  const escaped = escapeControlCharactersInStrings(input);
  assert.strictEqual(escaped, input);
  const parsed = JSON.parse(escaped);
  assert.strictEqual(parsed.text, 'Escaped quote: "Hello", Escaped newline: \\n, Escaped slash: \\\\');
});

test('parses flashcards with literal newlines inside answer text', () => {
  const raw = `{
    "flashcards": [
      {"question": "Q1", "answer": "Line 1\nLine 2"},
      {"question": "Q2", "answer": "Line 1\nLine 2"},
      {"question": "Q3", "answer": "Line 1\nLine 2"},
      {"question": "Q4", "answer": "Line 1\nLine 2"},
      {"question": "Q5", "answer": "Line 1\nLine 2"}
    ]
  }`;
  const cards = parseFlashcards(raw);
  assert.strictEqual(cards.length, FLASHCARD_COUNT);
  assert.strictEqual(cards[0].answer, 'Line 1\nLine 2');
  assert.strictEqual(cards[4].answer, 'Line 1\nLine 2');
});

test('parses flashcards with literal tabs inside question and answer text', () => {
  const raw = `{
    "flashcards": [
      {"question": "Term 1\tDefinition", "answer": "Tab separated\tanswer"},
      {"question": "Q2", "answer": "A2"},
      {"question": "Q3", "answer": "A3"},
      {"question": "Q4", "answer": "A4"},
      {"question": "Q5", "answer": "A5"}
    ]
  }`;
  const cards = parseFlashcards(raw);
  assert.strictEqual(cards.length, FLASHCARD_COUNT);
  assert.strictEqual(cards[0].question, 'Term 1\tDefinition');
  assert.strictEqual(cards[0].answer, 'Tab separated\tanswer');
});

test('preserves rejection of malformed / truncated JSON without inventing structure', () => {
  const truncatedWithControls = '{"flashcards": [{"question": "What is RNA?\n", "answer": "Ribonucleic';
  assert.throws(
    () => parseFlashcards(truncatedWithControls),
    (err: unknown) => err instanceof FlashcardParseError && err.code === 'INVALID_JSON'
  );
});

test('FlashcardParseError carries precise diagnostic error codes for each failure mode', () => {
  // EMPTY_RESPONSE
  assert.throws(
    () => parseFlashcards(''),
    (err: unknown) => err instanceof FlashcardParseError && err.code === 'EMPTY_RESPONSE'
  );

  // INVALID_JSON
  assert.throws(
    () => parseFlashcards('{ not valid json }'),
    (err: unknown) => err instanceof FlashcardParseError && err.code === 'INVALID_JSON'
  );

  // NOT_A_LIST
  assert.throws(
    () => parseFlashcards('{"otherKey": 123}'),
    (err: unknown) => err instanceof FlashcardParseError && err.code === 'NOT_A_LIST'
  );

  // INVALID_CARD_COUNT
  assert.throws(
    () => parseFlashcards(JSON.stringify({ flashcards: SAMPLE_5_CARDS.slice(0, 3) })),
    (err: unknown) => err instanceof FlashcardParseError && err.code === 'INVALID_CARD_COUNT'
  );

  // MISSING_FIELDS
  const missingFieldCards = [
    ...SAMPLE_5_CARDS.slice(0, 4),
    { question: 'Valid?', answer: '' },
  ];
  assert.throws(
    () => parseFlashcards(JSON.stringify({ flashcards: missingFieldCards })),
    (err: unknown) => err instanceof FlashcardParseError && err.code === 'MISSING_FIELDS'
  );
});

test('parseFixedFieldFlashcards normalizes valid card1..card5 JSON into 5 flashcards', () => {
  const raw = JSON.stringify({
    card1: { question: 'Q1', answer: 'A1' },
    card2: { question: 'Q2', answer: 'A2' },
    card3: { question: 'Q3', answer: 'A3' },
    card4: { question: 'Q4', answer: 'A4' },
    card5: { question: 'Q5', answer: 'A5' },
  });
  const cards = parseFixedFieldFlashcards(raw);
  assert.strictEqual(cards.length, FLASHCARD_COUNT);
  assert.strictEqual(cards[0].question, 'Q1');
  assert.strictEqual(cards[4].answer, 'A5');
});

test('parseFixedFieldFlashcards rejects missing card key', () => {
  const raw = JSON.stringify({
    card1: { question: 'Q1', answer: 'A1' },
    card2: { question: 'Q2', answer: 'A2' },
    card3: { question: 'Q3', answer: 'A3' },
    card4: { question: 'Q4', answer: 'A4' },
    // card5 missing!
  });
  assert.throws(
    () => parseFixedFieldFlashcards(raw),
    (err: unknown) => err instanceof FlashcardParseError && err.code === 'MISSING_FIELDS'
  );
});

test('parseFixedFieldFlashcards rejects empty question or answer', () => {
  const raw = JSON.stringify({
    card1: { question: 'Q1', answer: 'A1' },
    card2: { question: 'Q2', answer: 'A2' },
    card3: { question: '', answer: 'A3' }, // empty question
    card4: { question: 'Q4', answer: 'A4' },
    card5: { question: 'Q5', answer: 'A5' },
  });
  assert.throws(
    () => parseFixedFieldFlashcards(raw),
    (err: unknown) => err instanceof FlashcardParseError && err.code === 'MISSING_FIELDS'
  );
});

test('parseFlashcards transparently normalizes on-device fixed-field JSON shape', () => {
  const onDeviceJson = JSON.stringify({
    card1: { question: 'What is DNA?', answer: 'Deoxyribonucleic acid.' },
    card2: { question: 'What is RNA?', answer: 'Ribonucleic acid.' },
    card3: { question: 'What is ATP?', answer: 'Adenosine triphosphate.' },
    card4: { question: 'What is a codon?', answer: 'Three nucleotide sequence.' },
    card5: { question: 'What is a gene?', answer: 'Unit of heredity.' },
  });
  const cards = parseFlashcards(onDeviceJson);
  assert.strictEqual(cards.length, FLASHCARD_COUNT);
  assert.strictEqual(cards[0].question, 'What is DNA?');
  assert.strictEqual(cards[4].answer, 'Unit of heredity.');
});

test('parseFlashcards transparently normalizes markdown-fenced fixed-field JSON shape', () => {
  const onDeviceJson = `\`\`\`json\n{\n  "card1": {"question": "Q1", "answer": "A1"},\n  "card2": {"question": "Q2", "answer": "A2"},\n  "card3": {"question": "Q3", "answer": "A3"},\n  "card4": {"question": "Q4", "answer": "A4"},\n  "card5": {"question": "Q5", "answer": "A5"}\n}\n\`\`\``;
  const cards = parseFlashcards(onDeviceJson);
  assert.strictEqual(cards.length, FLASHCARD_COUNT);
  assert.strictEqual(cards[0].question, 'Q1');
  assert.strictEqual(cards[4].answer, 'A5');
});
