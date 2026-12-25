/** Dona un fitxer a l'usuari. A l'iPhone obre el menú de compartir («Save to Files»); al Mac el baixa.
 *  Torna false si l'usuari ho cancel·la. */
export async function entrega(nom: string, contingut: string, tipus: string): Promise<boolean> {
  const f = new File([contingut], nom, { type: tipus });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) {
    try {
      await navigator.share({ files: [f] });
      return true;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(f);
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
