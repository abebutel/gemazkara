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

// While the page is open every booklet keeps its own photo; the tab's storage holds the latest one, for a refresh.
const kept = new Map<string, string>();

export function keepPhoto(name: string, photo: string) {
  kept.set(name, photo);
  try {
    if (!photo && storedPhoto()?.name !== name) return;
    sessionStorage.removeItem(KEY);
    if (photo) sessionStorage.setItem(KEY, JSON.stringify({ name, photo }));
  } catch {
    // Storage is full or blocked: the photo is still kept until the page is closed.
  }
}

function storedPhoto(): { name: string; photo: string } | null {
  try {
    const stored = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    return typeof stored?.name === 'string' && isPhoto(stored.photo) ? stored : null;
  } catch {
    return null;
  }
}

export function keptPhoto(name: string): string {
  const stored = storedPhoto();
  return kept.get(name) ?? (stored?.name === name ? stored.photo : '');
}
