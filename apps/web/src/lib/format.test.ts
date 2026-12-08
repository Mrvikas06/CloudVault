import { describe, expect, it } from 'vitest';
import { formatBytes } from './format';

describe('formatBytes unit tests', () => {
  it('formats bytes, KB, MB, and GB cleanly', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(1024 * 1024)).toBe('1.0 MB');
    expect(formatBytes(1024 * 1024 * 1024)).toBe('1.0 GB');
  });
});
