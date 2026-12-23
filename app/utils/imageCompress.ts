/**
 * Client-side image compression for multipart uploads to stay safely under
 * serverless HTTP body limits (4.5 MB total per request on Vercel).
 */

const COMPRESS_THRESHOLD_BYTES = 850 * 1024;
const MAX_IMAGE_DIMENSION = 1600;
const JPEG_QUALITY = 0.82;

function toJpgFileName(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  const base = dot > 0 ? fileName.slice(0, dot) : fileName;
  return `${base}.jpg`;
}

export async function prepareEvidenceFile(file: File): Promise<File> {
  const isCompressible = file.type === 'image/jpeg' || file.type === 'image/png';
  if (!isCompressible || file.size <= COMPRESS_THRESHOLD_BYTES) {
    return file;
  }
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return file;
  }

  return new Promise<File>((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const largest = Math.max(img.naturalWidth, img.naturalHeight);
        const scale = largest > MAX_IMAGE_DIMENSION ? MAX_IMAGE_DIMENSION / largest : 1;
        const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
        const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob || blob.size >= file.size) {
              resolve(file);
              return;
            }
            const compressed = new File([blob], toJpgFileName(file.name), {
              type: 'image/jpeg',
              lastModified: file.lastModified,
            });
            resolve(compressed);
          },
          'image/jpeg',
          JPEG_QUALITY,
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}
