import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'jpeg-js';
import { COTE, Pixels } from './modele';

function octets(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

/** Découpe le carré central, réduit à 224×224 et lit les pixels, de la même façon partout. */
export async function lirePixels(uri: string, largeur: number, hauteur: number): Promise<Pixels> {
  const cote = Math.min(largeur, hauteur);
  const image = await ImageManipulator.manipulate(uri)
    .crop({
      originX: Math.floor((largeur - cote) / 2),
      originY: Math.floor((hauteur - cote) / 2),
      width: cote,
      height: cote,
    })
    .resize({ width: COTE, height: COTE })
    .renderAsync();
  const { base64 } = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.95, base64: true });
  if (!base64) throw new Error('Image illisible');
  return decode(octets(base64.replace(/^data:[^,]*,/, '')), { useTArray: true });
}
