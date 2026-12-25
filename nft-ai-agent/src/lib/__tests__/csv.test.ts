import { toCsv } from '../csv';

describe('csv export', () => {
  it('joins headers and rows', () => {
    const csv = toCsv(['a', 'b'], [[1, 2]]);
    expect(csv).toBe('a,b\r\n1,2');
  });

  it('quotes cells containing commas, quotes and newlines', () => {
    const csv = toCsv(['x'], [['hello, "world"\nline2']]);
    expect(csv).toContain('"hello, ""world""\nline2"');
  });

  it('maps null/undefined to empty cells', () => {
    expect(toCsv(['a', 'b'], [[null, undefined]])).toBe('a,b\r\n,');
  });
});
