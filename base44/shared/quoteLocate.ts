// Working out where a quotation sits in a document. Shared by the judgment point finder
// and the guided flow's "Read my documents" step, so both use one rule. No AI.

export function norm(value: unknown): string {
  return String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function flatten(value: string): string {
  return norm(value).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

// Paragraph numbers are read from the text, never from the AI. A block of text keeps the
// last number seen above it, so a continuation of paragraph 12 stays 12.
export function blocksOf(text: string): { number: string; flat: string }[] {
  const raw = text.split(/\n\s*\n/);
  const blocks: { number: string; flat: string }[] = [];
  let lastNumber = '';
  for (const rawBlock of raw) {
    const trimmed = rawBlock.trim();
    if (!trimmed) continue;
    const first = trimmed.split('\n')[0];
    const match = first.match(/^\[?(\d{1,3})(?:[.)\]]|\s{1,})/);
    if (match) lastNumber = match[1];
    blocks.push({ number: lastNumber, flat: flatten(trimmed) });
  }
  return blocks;
}

export function locateQuote(
  blocks: { number: string; flat: string }[],
  quote: string
): { found: boolean; paragraph: string } {
  const needle = flatten(quote);
  if (!needle) return { found: false, paragraph: '' };

  for (const block of blocks) {
    if (block.flat.includes(needle)) return { found: true, paragraph: block.number };
  }

  // A quote can run across two blocks: join them and work out which one it starts in.
  const offsets: number[] = [];
  let position = 0;
  for (const block of blocks) {
    offsets.push(position);
    position += block.flat.length + 1;
  }
  const joined = blocks.map((block) => block.flat).join(' ');
  const at = joined.indexOf(needle);
  if (at === -1) return { found: false, paragraph: '' };

  let index = 0;
  for (let i = 0; i < offsets.length; i += 1) {
    if (at >= offsets[i]) index = i;
  }
  return { found: true, paragraph: blocks[index]?.number || '' };
}