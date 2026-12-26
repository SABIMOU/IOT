import type { Modele as TypeModele, ModeleEmbarque } from './modele';

let chargement: Promise<{ modele: TypeModele; moteur: string }> | null = null;

/** Charge le modèle une seule fois, au premier appel. */
export function chargerIA() {
  chargement ??= (async () => {
    const [{ demarrerMoteur }, { Modele }] = [await import('./moteur'), await import('./modele')];
    const moteur = await demarrerMoteur();
    const poids = (await import('../../assets/mobilenet.json')).default as ModeleEmbarque;
    const labels = (await import('../../assets/imagenet.json')).default;
    return { modele: await Modele.charger(poids, labels), moteur };
  })().catch((e) => {
    chargement = null;
    throw e;
  });
  return chargement;
}
