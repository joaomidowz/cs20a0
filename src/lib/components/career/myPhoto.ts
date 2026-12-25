// src/lib/components/career/myPhoto.ts
// A foto que você põe no seu jogador. Fica só neste navegador: é cortada e reduzida aqui mesmo (o que também tira a
// localização e os outros dados do arquivo) e nunca sai do aparelho nem entra no save.
import { writable } from 'svelte/store';

const KEY = 'cs13a0-my-photo-v1';
const SIDE = 480;
export const MAX_FILE_MB = 20;
/** Só o que o próprio corte gera entra na tela. */
export const isOwnPhoto = (value: unknown): value is string => typeof value === 'string' && /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(value);

function read(): string | null {
  try { const saved = localStorage.getItem(KEY); return isOwnPhoto(saved) ? saved : null; } catch { return null; }
}

const store = writable<string | null>(typeof localStorage === 'undefined' ? null : read());
export const myPhoto = { subscribe: store.subscribe };

/** O quadrado que fica: a largura toda numa foto em pé, puxado para cima (o rosto), e o meio numa deitada. */
export function cropOf(width: number, height: number): { x: number; y: number; side: number } {
  const side = Math.min(width, height);
  return { x: Math.round((width - side) / 2), y: Math.round((height - side) * 0.2), side };
}

export type PhotoError = 'type' | 'size' | 'read' | 'space';

export async function setMyPhoto(file: File): Promise<PhotoError | null> {
  if (!file.type.startsWith('image/')) return 'type';
  if (file.size > MAX_FILE_MB * 1024 * 1024) return 'size';
  let data: string;
  try {
    const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const { x, y, side } = cropOf(image.width, image.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.min(SIDE, side);
    const context = canvas.getContext('2d')!;
    context.drawImage(image, x, y, side, side, 0, 0, canvas.width, canvas.height);
    data = canvas.toDataURL('image/webp', 0.86);
    // Navegador que não grava webp: jpeg, com o fundo da carta onde a foto é transparente.
    if (!data.startsWith('data:image/webp')) {
      context.globalCompositeOperation = 'destination-over';
      context.fillStyle = '#1b2126';
      context.fillRect(0, 0, canvas.width, canvas.height);
      data = canvas.toDataURL('image/jpeg', 0.86);
    }
    image.close();
  } catch { return 'read'; }
  if (!isOwnPhoto(data)) return 'read';
  store.set(data);
  try { localStorage.setItem(KEY, data); } catch { return 'space'; }
  return null;
}

export function clearMyPhoto() {
  store.set(null);
  try { localStorage.removeItem(KEY); } catch { /* sem armazenamento: some da tela, que é o que dá */ }
}
