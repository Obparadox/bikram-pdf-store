import { isInlineBookCover } from './driveBookFiles';

export const isInlineArtwork = isInlineBookCover;

// Keep the full aspect ratio and strip metadata. Never truncate encoded image bytes.
export async function prepareArtwork(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(()=>{
    throw new Error('Could not read this image. Try another PNG, JPEG or WebP.');
  });
  const canvas = document.createElement('canvas');
  try {
    const longest = Math.max(bitmap.width,bitmap.height);
    for (const bound of [1100,880,700,540,400,300,220]) {
      const ratio = Math.min(1,bound / longest);
      canvas.width = Math.max(1,Math.round(bitmap.width*ratio));
      canvas.height = Math.max(1,Math.round(bitmap.height*ratio));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Image processing is unavailable in this browser.');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      for (const quality of [0.86,0.72,0.57]) {
        let result = canvas.toDataURL('image/webp',quality);
        if (!result.startsWith('data:image/webp;')) {
          ctx.globalCompositeOperation = 'destination-over';
          ctx.fillStyle = '#fff';
          ctx.fillRect(0,0,canvas.width,canvas.height);
          result = canvas.toDataURL('image/jpeg',quality);
        }
        if (isInlineArtwork(result)) return result;
      }
    }
    throw new Error('Could not fit the image. Try a smaller file.');
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 0;
  }
}
