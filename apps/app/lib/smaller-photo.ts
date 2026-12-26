/**
 * A photo from a new phone can be 10 MB. The live app takes 4.5 MB at most
 * (Vercel's limit), and on a phone a big one is slow to send. So it is made
 * smaller here first: still sharper than any screen shows it, about a tenth of
 * the size.
 */

const LONGEST_SIDE = 2400;
const QUALITY = 0.85;
/** Small enough to send as it is. */
const FINE_BYTES = 1024 * 1024;

export async function smallerPhoto(photo: File): Promise<Blob> {
  if (photo.size <= FINE_BYTES) {
    return photo;
  }
  const url = URL.createObjectURL(photo);
  try {
    // Through a real image, so a photo taken sideways comes out upright.
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: wide, naturalHeight: high } = image;
    const scale = Math.min(1, LONGEST_SIDE / Math.max(wide, high));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(wide * scale);
    canvas.height = Math.round(high * scale);
    const pen = canvas.getContext('2d');
    if (!pen) {
      return photo;
    }
    // A floor plan can have a see-through background, which a JPEG turns black.
    pen.fillStyle = 'white';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(image, 0, 0, canvas.width, canvas.height);
    const small = await new Promise<Blob | null>((done) =>
      canvas.toBlob(done, 'image/jpeg', QUALITY)
    );
    return small && small.size < photo.size ? small : photo;
  } catch {
    // Not a picture this phone can open. The server says what is wrong with it.
    return photo;
  } finally {
    URL.revokeObjectURL(url);
  }
}
