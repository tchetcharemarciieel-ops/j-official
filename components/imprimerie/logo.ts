/** Réduit un logo choisi par l'utilisateur à 160 px au plus (PNG) pour le stocker dans les réglages. */
export async function shrinkLogo(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error("Logo : PNG, JPEG ou WebP.");
  if (file.size > 4_000_000) throw new Error("Logo trop lourd (4 Mo au maximum).");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ko(new Error("Image illisible."));
      i.src = url;
    });
    const k = Math.min(1, 160 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.width * k));
    c.height = Math.max(1, Math.round(img.height * k));
    c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
    const out = c.toDataURL("image/png");
    if (out.length > 190_000) throw new Error("Logo trop détaillé : choisissez une image plus simple.");
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}
