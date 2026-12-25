import { z } from "zod";

/** Server-side check of an image made by toLogoPng. Rejects anything that is not a PNG. */
export const pngDataUrl = z
  .string()
  .max(400_000, "That image is too detailed. Try a simpler one")
  .regex(/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/, "Choose an image file");

export const pngBase64 = (dataUrl: string) => dataUrl.slice(dataUrl.indexOf(",") + 1);
