/**
 * Photo du téléphone → JPEG léger (2480 px au plus, soit un A4 à 300 dpi). Les photos d'iPhone (HEIC) sont
 * converties ; les petites images PNG ou JPEG déjà raisonnables sont envoyées telles quelles. Un envoi plus
 * léger part beaucoup plus vite sur un réseau mobile.
 */
const MAX_SIDE = 2480;
const KEEP_BELOW = 1_200_000;

export const isImageFile = (f: File) => f.type.startsWith("image/") || /\.(heic|heif|webp|gif|bmp|jpe?g|png)$/i.test(f.name);

export async function prepareImage(file: File): Promise<File> {
  const plain = /^image\/(jpeg|png)$/.test(file.type) && /\.(jpe?g|png)$/i.test(file.name);
  let bitmap: ImageBitmap | HTMLImageElement;
  let w: number;
  let h: number;
  const url = URL.createObjectURL(file);
  try {
    if ("createImageBitmap" in window) {
      try {
        bitmap = await createImageBitmap(file);
      } catch {
        bitmap = await load(url);
      }
    } else {
      bitmap = await load(url);
    }
    w = "naturalWidth" in bitmap ? bitmap.naturalWidth : bitmap.width;
    h = "naturalHeight" in bitmap ? bitmap.naturalHeight : bitmap.height;
    if (plain && file.size <= KEEP_BELOW && Math.max(w, h) <= MAX_SIDE) return file;
    const k = Math.min(1, MAX_SIDE / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * k));
    c.height = Math.max(1, Math.round(h * k));
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bitmap, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.88));
    if (!blob) throw new Error("blob");
    const base = file.name.replace(/\.[^.]*$/, "") || "photo";
    return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function load(url: string) {
  return new Promise<HTMLImageElement>((ok, ko) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ko(new Error("image"));
    i.src = url;
  });
}
