import { describe, expect, it } from 'vitest';
import { validateFileType, validateUploadSize } from './file-rules.js';

describe('file-rules unit tests', () => {
  it('allows safe file types and rejects blocked executable extensions/MIME types', () => {
    expect(() => validateFileType('report.pdf', 'application/pdf')).not.toThrow();
    expect(() => validateFileType('photo.png', 'image/png')).not.toThrow();
    expect(() => validateFileType('payload.exe', 'application/octet-stream')).toThrow();
    expect(() => validateFileType('script.sh', 'application/x-sh')).toThrow();
  });

  it('validates upload size against quota boundaries', () => {
    expect(() => validateUploadSize(100, 1000, 900)).not.toThrow();
    expect(() => validateUploadSize(101, 1000, 900)).toThrow(/quota/i);
    expect(() => validateUploadSize(0, 1000, 0)).toThrow();
  });
});
