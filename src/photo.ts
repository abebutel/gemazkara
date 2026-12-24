// The optional photo stays in this browser tab, tied to the name it was added for.
// It is never part of the link; only the PDF button sends it, to make the file.
const KEY = 'azkara-photo';
const MAX_SIDE = 1200;
export const MAX_PHOTO_LENGTH = 2_000_000;
const isPhoto = (value: unknown): value is string => typeof value === 'string' && value.startsWith('data:image/jpeg;base64,');

/** Shrinks the chosen picture. Drawing it again also drops hidden details such as the place it was taken. */
export async function readPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.6, 0.4]) {
      const photo = canvas.toDataURL('image/jpeg', quality);
      if (isPhoto(photo) && photo.length <= MAX_PHOTO_LENGTH) return photo;
    }
    throw new Error('Photo too large');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function keepPhoto(name: string, photo: string) {
  try {
    if (photo) sessionStorage.setItem(KEY, JSON.stringify({ name, photo }));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Storage is full or blocked: the photo still shows until the page is closed.
  }
}

export function keptPhoto(name: string): string {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    return kept?.name === name && isPhoto(kept.photo) ? kept.photo : '';
  } catch {
    return '';
  }
}
