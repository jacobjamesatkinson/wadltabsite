const SIZE = 256;

/**
 * Browser only: redraw a chosen image as a small PNG data URL. Keeps uploads small and
 * drops anything that is not pixels, such as scripts inside an SVG.
 */
export async function toLogoPng(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error("That file could not be read as an image");
    });
    // An SVG may not state a size.
    const width = image.naturalWidth || SIZE;
    const height = image.naturalHeight || SIZE;
    const scale = SIZE / Math.max(width, height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}
