export interface ParsedGradeCell {
  value: string;
  absent: boolean;
}

export interface ParsedPasteResult {
  entries: ParsedGradeCell[];
  skippedCount: number;
}

const ABSENT_TOKENS = new Set(['abs', 'abj', 'ab', 'absent', 'absente', 'a']);

/**
 * Parse a single or multi-line Excel/CSV clipboard snippet into validated 0–20 grade cells.
 * Supports French decimal commas ("14,5"), dots ("14.5"), and absent markers ("ABS", "ABJ", "A").
 * Multi-column pastes (tab-separated) take the first non-empty numeric/absent token on each row.
 */
export function parsePastedGrades(rawText: string): ParsedPasteResult {
  if (!rawText || !rawText.trim()) {
    return { entries: [], skippedCount: 0 };
  }

  const lines = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const entries: ParsedGradeCell[] = [];
  let skippedCount = 0;

  for (const rawLine of lines) {
    const trimmedLine = rawLine.trim();
    if (!trimmedLine) {
      continue;
    }

    // If copied from multiple Excel columns, pick the rightmost grade-like cell or first cell
    const cells = trimmedLine.split('\t').map((c) => c.trim()).filter(Boolean);
    const token = cells.length > 0 ? cells[0] : trimmedLine;
    const normalized = token.toLowerCase();

    if (ABSENT_TOKENS.has(normalized)) {
      entries.push({ value: '', absent: true });
      continue;
    }

    const numericCandidate = token.replace(',', '.').replace(/\s+/g, '');
    if (!/^-?\d+(\.\d+)?$/.test(numericCandidate)) {
      skippedCount += 1;
      continue;
    }

    const num = Number.parseFloat(numericCandidate);
    if (!Number.isFinite(num) || num < 0 || num > 20) {
      skippedCount += 1;
      continue;
    }

    // Round to 2 decimal places max without trailing noise
    const formatted = Number.isInteger(num) ? String(num) : String(Math.round(num * 100) / 100);
    entries.push({ value: formatted, absent: false });
  }

  return { entries, skippedCount };
}
