

export type ImageQualityLevel = "poor" | "medium" | "good";

export interface ImageQualityResult {
  level: ImageQualityLevel;
  dpi: number;
  widthPx: number;
  heightPx: number;
  message: string;
}

/** Calcula o DPI efetivo da imagem para o tamanho final informado em centímetros. */
export async function analyzeImageQuality(
  file: File,
  widthCm: number,
  heightCm: number,
): Promise<ImageQualityResult | null> {
  if (!/^image\/(jpeg|png)$/.test(file.type) || widthCm <= 0 || heightCm <= 0) return null;
  const dimensions = await new Promise<{ width: number; height: number } | null>((resolve) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve({ width: image.naturalWidth, height: image.naturalHeight }); };
    image.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    image.src = url;
  });
  if (!dimensions) return null;
  const widthIn = widthCm / 2.54;
  const heightIn = heightCm / 2.54;
  const dpi = Math.round(Math.min(dimensions.width / widthIn, dimensions.height / heightIn));
  if (dpi < 100) return { level: "poor", dpi, widthPx: dimensions.width, heightPx: dimensions.height, message: "Sua imagem está muito pequena para este produto. Vai ficar pixelada ou embaçada na impressão." };
  if (dpi < 200) return { level: "medium", dpi, widthPx: dimensions.width, heightPx: dimensions.height, message: "Qualidade aceitável. Pode perder um pouco de nitidez se vista muito de perto." };
  return { level: "good", dpi, widthPx: dimensions.width, heightPx: dimensions.height, message: "Perfeito! Seu arquivo está em alta resolução e pronto para impressão." };
}

export function professionalFileNotice(file: File): string | null {
  const extension = file.name.split(".").pop()?.toUpperCase();
  return extension && ["PDF", "CDR", "PSD"].includes(extension)
    ? `O formato ${extension} é um arquivo profissional! Nossa equipe e nosso sistema avançado vão validar a resolução e o tamanho dele assim que você concluir o pedido.`
    : null;
}
