const dataUrlCache = new Map<string, Promise<string>>();

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        resolve(reader.result);
        return;
      }
      reject(new Error('La referencia del vestuario no es una imagen válida'));
    };
    reader.onerror = () => reject(new Error('No se pudo leer la referencia del vestuario'));
    reader.readAsDataURL(blob);
  });
}

export function imageSrcToDataUrl(src: string): Promise<string> {
  const cached = dataUrlCache.get(src);
  if (cached) return cached;

  const pending = fetch(src)
    .then((response) => {
      if (!response.ok) {
        throw new Error('No se pudo cargar la referencia del vestuario');
      }
      return response.blob();
    })
    .then(readBlobAsDataUrl)
    .catch((error: unknown) => {
      dataUrlCache.delete(src);
      throw error;
    });

  dataUrlCache.set(src, pending);
  return pending;
}
