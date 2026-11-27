export const ARTWORK_UPLOAD_MODES = ["full", "logo", "hidden"] as const;

export type ArtworkUploadMode = (typeof ARTWORK_UPLOAD_MODES)[number];

export function normalizeArtworkUploadMode(
  mode: unknown,
  legacyShowArtworkUpload?: boolean | null,
): ArtworkUploadMode {
  if (mode === "full" || mode === "logo" || mode === "hidden") return mode;
  return legacyShowArtworkUpload === false ? "hidden" : "full";
}

export function artworkModeRequiresUpload(mode: ArtworkUploadMode): boolean {
  return mode !== "hidden";
}

export function artworkModeLabel(mode: ArtworkUploadMode): string {
  if (mode === "logo") return "Logo enviada";
  if (mode === "hidden") return "Arte pronta / Modelo padrão";
  return "Arte enviada";
}
