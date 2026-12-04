/** A photo from public/photos with its smaller copies, so each screen loads the size it shows rather than the original. */
import type { ImgHTMLAttributes } from 'react';
import { photoSrcSet, photoUrl } from '../lib/data.ts';
import { DRAWN_AT, type PhotoSize } from '../lib/photos.ts';

export function PhotoImg({ file, size, ...img }: { file: string; size: PhotoSize } & Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet' | 'sizes'>) {
  // A page's header photo paints as soon as it's in; the rest decode off the main thread.
  const decoding = img.fetchPriority === 'high' ? undefined : 'async';
  return <img src={photoUrl(file)} srcSet={photoSrcSet(file)} sizes={DRAWN_AT[size]} decoding={decoding} {...img} />;
}
