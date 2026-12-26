// Télécharge MobileNet v1 (alpha 0,50, entrée 224×224) et l'écrit dans assets/mobilenet.json,
// avec des poids sur 16 bits au lieu de 32. À relancer seulement pour changer de modèle.
//   node scripts/preparer-modele.mjs
import { writeFileSync } from 'node:fs';

const BASE = 'https://storage.googleapis.com/tfjs-models/tfjs/mobilenet_v1_0.50_224';

const modele = await (await fetch(`${BASE}/model.json`)).json();
const specs = [];
const morceaux = [];

for (const groupe of modele.weightsManifest) {
  const parties = await Promise.all(
    groupe.paths.map(async (p) => Buffer.from(await (await fetch(`${BASE}/${p}`)).arrayBuffer())),
  );
  const octets = Buffer.concat(parties);
  let position = 0;
  for (const poids of groupe.weights) {
    if (poids.dtype !== 'float32') throw new Error(`Type inattendu : ${poids.dtype}`);
    const taille = poids.shape.reduce((a, b) => a * b, 1);
    const valeurs = new Float32Array(taille);
    for (let i = 0; i < taille; i++) valeurs[i] = octets.readFloatLE(position + 4 * i);
    position += 4 * taille;

    let min = Infinity;
    let max = -Infinity;
    for (const v of valeurs) { min = Math.min(min, v); max = Math.max(max, v); }
    const scale = (max - min) / 65535 || 1;
    const q = Buffer.alloc(2 * taille);
    valeurs.forEach((v, i) => q.writeUInt16LE(Math.round((v - min) / scale), 2 * i));
    morceaux.push(q);
    specs.push({ ...poids, quantization: { min, scale, dtype: 'uint16' } });
  }
}

const poids = Buffer.concat(morceaux);
writeFileSync('assets/mobilenet.json', JSON.stringify({
  modelTopology: modele.modelTopology,
  weightSpecs: specs,
  weightData: poids.toString('base64'),
}));
console.log(`assets/mobilenet.json écrit (${(poids.length / 1e6).toFixed(1)} Mo de poids)`);
