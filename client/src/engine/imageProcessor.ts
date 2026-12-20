/** Preferred format, with JPEG as a fallback for browsers that don't support WebP encoding (e.g. iOS Safari < 17). */
const PREFERRED_MIME = 'image/webp';
const FALLBACK_MIME = 'image/jpeg';

function supportsWebpEncoding(): boolean {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    return canvas.toDataURL(PREFERRED_MIME).startsWith('data:image/webp');
  } catch {
    return false;
  }
}

export async function captureAndCompressFrame(
  videoEl: HTMLVideoElement,
  maxDimension = 1080,
  quality = 0.82,
): Promise<{ blob: Blob; mimeType: string; width: number; height: number }> {
  const { videoWidth, videoHeight } = videoEl;
  if (!videoWidth || !videoHeight) {
    throw new Error('The camera is not ready yet. Try again in a moment.');
  }
  if (maxDimension <= 0 || quality <= 0 || quality > 1) {
    throw new Error('Invalid image compression settings.');
  }

  const scale = Math.min(1, maxDimension / Math.max(videoWidth, videoHeight));
  const width = Math.max(1, Math.round(videoWidth * scale));
  const height = Math.max(1, Math.round(videoHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D context is unavailable.');
  context.drawImage(videoEl, 0, 0, width, height);

  const mimeType = supportsWebpEncoding() ? PREFERRED_MIME : FALLBACK_MIME;

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Image compression failed.'));
      },
      mimeType,
      quality,
    );
  });

  return { blob, mimeType, width, height };
}
