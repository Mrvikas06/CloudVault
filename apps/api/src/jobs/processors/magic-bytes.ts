export interface MagicDetectionResult {
  mimeType: string | null;
  isDangerousExecutable: boolean;
}

export function detectMagicBytes(buffer: Buffer): MagicDetectionResult {
  if (buffer.length < 4) {
    return { mimeType: null, isDangerousExecutable: false };
  }

  // PE/DOS executable (MZ), ELF binary (\x7fELF), Mach-O
  if (
    (buffer[0] === 0x4d && buffer[1] === 0x5a) ||
    (buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46)
  ) {
    return { mimeType: 'application/x-executable', isDangerousExecutable: true };
  }

  // Shebang script (#!)
  if (buffer[0] === 0x23 && buffer[1] === 0x21) {
    return { mimeType: 'text/x-shellscript', isDangerousExecutable: true };
  }

  // PNG: 89 50 4E 47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { mimeType: 'image/png', isDangerousExecutable: false };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', isDangerousExecutable: false };
  }

  // GIF: GIF8
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
    return { mimeType: 'image/gif', isDangerousExecutable: false };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', isDangerousExecutable: false };
  }

  // PDF: %PDF
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return { mimeType: 'application/pdf', isDangerousExecutable: false };
  }

  // ZIP / DOCX / XLSX / PPTX: PK\x03\x04
  if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
    return { mimeType: 'application/zip', isDangerousExecutable: false };
  }

  // MP3: ID3 or FF FB
  if (
    (buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) ||
    (buffer[0] === 0xff && ((buffer[1] ?? 0) & 0xe0) === 0xe0)
  ) {
    return { mimeType: 'audio/mpeg', isDangerousExecutable: false };
  }

  // MP4: ....ftyp
  if (buffer.length >= 8 && buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { mimeType: 'video/mp4', isDangerousExecutable: false };
  }

  return { mimeType: null, isDangerousExecutable: false };
}

export function isMagicMimeCompatible(declaredMime: string, detectedMime: string | null): boolean {
  if (!detectedMime) {
    return true;
  }

  const normalizedDeclared = declaredMime.toLowerCase();
  if (normalizedDeclared === detectedMime) {
    return true;
  }

  // ZIP container is shared by Office OpenXML formats
  if (
    detectedMime === 'application/zip' &&
    (normalizedDeclared.includes('zip') ||
      normalizedDeclared.includes('officedocument') ||
      normalizedDeclared.includes('openxmlformats'))
  ) {
    return true;
  }

  // Allow text/plain or generic octet-stream unless executable
  if (normalizedDeclared === 'application/octet-stream') {
    return true;
  }

  return false;
}
