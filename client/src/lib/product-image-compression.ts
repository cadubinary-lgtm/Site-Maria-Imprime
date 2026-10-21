export const PRODUCT_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

const JPEG_QUALITY_STEPS = [0.86, 0.76, 0.66, 0.56, 0.46];
const MAX_DIMENSION = 2400;
const MIN_DIMENSION = 800;

const getJpegName = (name: string) => {
  const withoutExtension = name.replace(/\.[^.]+$/, "").trim() || "produto";
  return `${withoutExtension}.jpg`;
};

const loadImage = (file: File): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Não foi possível ler a imagem selecionada."));
    };
    image.src = objectUrl;
  });

const canvasToBlob = (canvas: HTMLCanvasElement, quality: number): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Não foi possível otimizar a imagem."))),
      "image/jpeg",
      quality,
    );
  });

/**
 * Mantém arquivos pequenos intactos. Imagens maiores são redimensionadas
 * proporcionalmente e reencodadas em JPEG até ficarem abaixo de 2 MB.
 */
export async function optimizeProductImage(file: File): Promise<File> {
  if (file.size <= PRODUCT_IMAGE_MAX_BYTES) return file;

  const image = await loadImage(file);
  if (!image.naturalWidth || !image.naturalHeight) {
    throw new Error("A imagem selecionada não possui dimensões válidas.");
  }

  const largestSide = Math.max(image.naturalWidth, image.naturalHeight);
  let scale = Math.min(1, MAX_DIMENSION / largestSide);
  let width = Math.max(1, Math.round(image.naturalWidth * scale));
  let height = Math.max(1, Math.round(image.naturalHeight * scale));
  let bestBlob: Blob | null = null;

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Seu navegador não permite otimizar esta imagem.");

    // O JPEG não suporta transparência; o fundo branco evita áreas pretas
    // quando um PNG transparente precisar ser convertido para caber no limite.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    for (const quality of JPEG_QUALITY_STEPS) {
      const blob = await canvasToBlob(canvas, quality);
      bestBlob = blob;
      if (blob.size <= PRODUCT_IMAGE_MAX_BYTES) {
        return new File([blob], getJpegName(file.name), {
          type: "image/jpeg",
          lastModified: file.lastModified,
        });
      }
    }

    if (width <= MIN_DIMENSION && height <= MIN_DIMENSION) break;
    scale *= 0.82;
    width = Math.max(1, Math.round(image.naturalWidth * scale));
    height = Math.max(1, Math.round(image.naturalHeight * scale));
  }

  if (bestBlob && bestBlob.size <= PRODUCT_IMAGE_MAX_BYTES) {
    return new File([bestBlob], getJpegName(file.name), {
      type: "image/jpeg",
      lastModified: file.lastModified,
    });
  }

  throw new Error("Não foi possível reduzir a imagem para menos de 2MB. Tente uma foto com menor resolução.");
}
