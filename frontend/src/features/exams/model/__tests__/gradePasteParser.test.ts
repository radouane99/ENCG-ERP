import { describe, expect, it } from 'vitest';
import { parsePastedGrades } from '../gradePasteParser';

describe('parsePastedGrades', () => {
  it('parses French decimal commas, dots, and integers', () => {
    const res = parsePastedGrades('14,5\n12.75\n20\n0');
    expect(res.skippedCount).toBe(0);
    expect(res.entries).toEqual([
      { value: '14.5', absent: false },
      { value: '12.75', absent: false },
      { value: '20', absent: false },
      { value: '0', absent: false },
    ]);
  });

  it('detects ABS, ABJ, Absent, and A tokens as absent', () => {
    const res = parsePastedGrades('ABS\nabj\nAbsent\nA\n15,25');
    expect(res.skippedCount).toBe(0);
    expect(res.entries).toEqual([
      { value: '', absent: true },
      { value: '', absent: true },
      { value: '', absent: true },
      { value: '', absent: true },
      { value: '15.25', absent: false },
    ]);
  });

  it('skips out-of-range (<0 or >20) and non-numeric headers while counting skipped rows', () => {
    const res = parsePastedGrades('Note\n21\n-1\n16,5\nabc\n18');
    expect(res.skippedCount).toBe(4);
    expect(res.entries).toEqual([
      { value: '16.5', absent: false },
      { value: '18', absent: false },
    ]);
  });

  it('handles Windows CRLF line endings and ignores blank trailing lines', () => {
    const res = parsePastedGrades('11,5\r\n13\r\n\r\n');
    expect(res.skippedCount).toBe(0);
    expect(res.entries).toEqual([
      { value: '11.5', absent: false },
      { value: '13', absent: false },
    ]);
  });
});
