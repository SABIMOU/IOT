// Mesure l'apprentissage continu sur un dossier de photos JPEG rangées par classe.
//   npx tsx scripts/evaluer.ts chemin/vers/flower_photos
// Les classes sont apprises l'une après l'autre. On compare la méthode de l'application
// à un classifieur entraîné par gradient sur la seule classe du moment.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as tf from '@tensorflow/tfjs-core';
import { decode } from 'jpeg-js';
import labels from '../assets/imagenet.json';
import poids from '../assets/mobilenet.json';
import { apprendre, reconnaitre, type Memoire } from '../src/ia/apprentissage';
import { COTE, Modele, type ModeleEmbarque, type Pixels } from '../src/ia/modele';
import { demarrerMoteur } from '../src/ia/moteur';

const PHOTOS_APPRISES = 20;
const PHOTOS_TESTEES = 40;

function lire(chemin: string): Pixels {
  const { width, height, data } = decode(readFileSync(chemin), { useTArray: true });
  const cote = Math.min(width, height);
  const [y, x] = [(height - cote) / 2 / height, (width - cote) / 2 / width];
  const reduite = tf.tidy(() => tf.image.cropAndResize(
    tf.tensor4d(Float32Array.from(data), [1, height, width, 4]),
    [[y, x, 1 - y, 1 - x]], [0], [COTE, COTE],
  ).dataSync());
  return { width: COTE, height: COTE, data: Uint8Array.from(reduite) };
}

async function main() {
  const dossier = process.argv[2];
  if (!dossier) throw new Error('Indique le dossier des photos.');
  await demarrerMoteur();
  const modele = await Modele.charger(poids as ModeleEmbarque, labels);

  const classes = readdirSync(dossier, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  const donnees: { classe: string; apprises: number[][]; testees: number[][] }[] = [];
  for (const classe of classes) {
    const fichiers = readdirSync(join(dossier, classe)).filter((f) => /\.jpe?g$/i.test(f)).sort()
      .slice(0, PHOTOS_APPRISES + PHOTOS_TESTEES);
    const empreintes: number[][] = [];
    for (const f of fichiers) empreintes.push((await modele.analyser(lire(join(dossier, classe, f)))).empreinte);
    donnees.push({ classe, apprises: empreintes.slice(0, PHOTOS_APPRISES), testees: empreintes.slice(PHOTOS_APPRISES) });
  }

  const justesse = (vues: typeof donnees, predire: (e: number[]) => string) => {
    const tests = vues.flatMap((d) => d.testees.map((e) => predire(e) === d.classe));
    return `${((100 * tests.filter(Boolean).length) / tests.length).toFixed(1)} %`;
  };

  console.log(`\n${classes.length} classes, ${PHOTOS_TESTEES} photos de test par classe, jamais apprises`);
  for (const n of [1, 5, 10, 20]) {
    let m: Memoire = [];
    for (const d of donnees) for (const e of d.apprises.slice(0, n)) m = apprendre(m, d.classe, e);
    const scores = donnees.flatMap((d) => d.testees.map((e) => reconnaitre(m, e)[0].confidence));
    console.log(`${n} photo(s) par classe : ${justesse(donnees, (e) => reconnaitre(m, e)[0].label)}`
      + ` (confiance moyenne ${(100 * scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)} %)`);
  }

  console.log('\nClasses apprises une à une, 20 photos chacune, justesse sur toutes les classes déjà vues');
  let memoire: Memoire = [];
  const taille = donnees[0].apprises[0].length;
  const w = classes.map(() => new Float64Array(taille + 1));
  const unitaire = (e: number[]) => { const n = Math.hypot(...e); return [...e.map((x) => x / n), 1]; };
  const probas = (x: number[]) => {
    const z = w.map((ligne) => ligne.reduce((s, v, i) => s + v * x[i], 0));
    const max = Math.max(...z);
    const p = z.map((v) => Math.exp(v - max));
    const total = p.reduce((a, b) => a + b, 0);
    return p.map((v) => v / total);
  };
  donnees.forEach((d, k) => {
    for (const e of d.apprises) memoire = apprendre(memoire, d.classe, e);
    for (let tour = 0; tour < 30; tour++) {
      for (const e of d.apprises) {
        const x = unitaire(e);
        probas(x).forEach((p, c) => {
          const ecart = p - (c === k ? 1 : 0);
          for (let i = 0; i < x.length; i++) w[c][i] -= 0.5 * ecart * x[i];
        });
      }
    }
    if (k === 0) return;
    const vues = donnees.slice(0, k + 1);
    const gradient = (e: number[]) => { const p = probas(unitaire(e)); return classes[p.indexOf(Math.max(...p))]; };
    console.log(`${k + 1} classes : moyennes ${justesse(vues, (e) => reconnaitre(memoire, e)[0].label)}, `
      + `gradient seul ${justesse(vues, gradient)}`);
  });
}

main().catch((e) => { console.error(e); process.exit(1); });
