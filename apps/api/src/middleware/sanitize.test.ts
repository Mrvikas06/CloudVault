import { describe, expect, it } from 'vitest';
import { sanitizeString, sanitizeValue } from './sanitize.js';

describe('sanitize middleware unit tests', () => {
  it('strips null bytes and control characters while preserving tabs/newlines', () => {
    expect(sanitizeString('  hello\u0000world\u0007  ')).toBe('helloworld');
    expect(sanitizeString('line1\nline2')).toBe('line1\nline2');
  });

  it('strips prototype pollution keys recursively', () => {
    const raw = JSON.parse(
      '{"name":" safe\\u0000 ","__proto__":{"polluted":true},"nested":{"constructor":"bad","ok":" yes "}}',
    ) as unknown;

    const cleaned = sanitizeValue(raw) as Record<string, unknown>;
    expect(cleaned.name).toBe('safe');
    expect(Object.prototype.hasOwnProperty.call(cleaned, '__proto__')).toBe(false);
    expect(cleaned.nested).toEqual({ ok: 'yes' });
  });
});
