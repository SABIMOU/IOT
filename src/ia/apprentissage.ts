/**
 * Apprentissage continu par « moyenne la plus proche ».
 *
 * Le réseau reste figé. Pour chaque classe, on garde seulement la moyenne des empreintes
 * de ses photos et leur nombre. Ajouter une photo met à jour une moyenne et ne touche pas
 * aux autres : apprendre une classe n'efface donc pas les précédentes, et aucune photo
 * n'a besoin d'être conservée.
 */
export type ClasseApprise = { nom: string; photos: number; moyenne: number[] };
export type Memoire = ClasseApprise[];

/**
 * Écart entre deux ressemblances qui multiplie le score par e. La confiance
 * obtenue reste ainsi du même ordre que la justesse mesurée par scripts/evaluer.ts.
 */
const TEMPERATURE = 0.04;

function normaliser(v: number[]): number[] {
  const norme = Math.sqrt(v.reduce((somme, x) => somme + x * x, 0));
  return norme > 0 ? v.map((x) => x / norme) : v;
}

const memeNom = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();

export function apprendre(memoire: Memoire, nom: string, empreinte: number[]): Memoire {
  const propre = nom.trim();
  if (!propre) throw new Error('Donne un nom à la classe.');
  const e = normaliser(empreinte);
  if (!memoire.some((c) => memeNom(c.nom, propre))) {
    return [...memoire, { nom: propre, photos: 1, moyenne: e }];
  }
  return memoire.map((c) => (memeNom(c.nom, propre)
    ? {
      ...c,
      photos: c.photos + 1,
      moyenne: c.moyenne.map((m, i) => m + (e[i] - m) / (c.photos + 1)),
    }
    : c));
}

export function oublier(memoire: Memoire, nom: string): Memoire {
  return memoire.filter((c) => !memeNom(c.nom, nom));
}

/** Classe l'image parmi les classes apprises. Il en faut au moins deux pour comparer. */
export function reconnaitre(memoire: Memoire, empreinte: number[]) {
  if (memoire.length < 2) return [];
  const e = normaliser(empreinte);
  const ressemblances = memoire.map((c) => {
    const m = normaliser(c.moyenne);
    return m.reduce((somme, x, i) => somme + x * e[i], 0);
  });
  const max = Math.max(...ressemblances);
  const poids = ressemblances.map((r) => Math.exp((r - max) / TEMPERATURE));
  const total = poids.reduce((a, b) => a + b, 0);
  return memoire
    .map((c, i) => ({ label: c.nom, confidence: poids[i] / total }))
    .sort((a, b) => b.confidence - a.confidence);
}

/** Relit une mémoire enregistrée ; tout ce qui n'a pas la bonne forme est ignoré. */
export function lireMemoire(texte: string | null): Memoire {
  if (!texte) return [];
  try {
    const lu: unknown = JSON.parse(texte);
    if (!Array.isArray(lu)) return [];
    return lu.filter((c): c is ClasseApprise => typeof c?.nom === 'string'
      && Number.isInteger(c.photos) && c.photos > 0
      && Array.isArray(c.moyenne) && c.moyenne.length > 0 && c.moyenne.every(Number.isFinite));
  } catch {
    return [];
  }
}
