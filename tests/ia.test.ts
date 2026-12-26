import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { decode } from 'jpeg-js';
import labels from '../assets/imagenet.json';
import poids from '../assets/mobilenet.json';
import { apprendre, lireMemoire, oublier, reconnaitre, type Memoire } from '../src/ia/apprentissage';
import { Modele, preparerEntree } from '../src/ia/modele';
import { demarrerMoteur } from '../src/ia/moteur';

const image = (nom: string) =>
  decode(readFileSync(`tests/images/${nom}.jpg`), { useTArray: true });

let modele: Modele;
before(async () => {
  await demarrerMoteur();
  modele = await Modele.charger(poids, labels);
});

test('le modèle reconnaît un chat et un café', async () => {
  const chat = (await modele.analyser(image('chat'))).predictions;
  assert.ok(['tabby', 'tiger cat', 'Egyptian cat', 'lynx'].includes(chat[0].label), chat[0].label);
  const cafe = (await modele.analyser(image('cafe'))).predictions;
  assert.ok(['espresso', 'cup', 'coffee mug'].includes(cafe[0].label), cafe[0].label);
});

test('la même image donne toujours le même résultat', async () => {
  assert.deepEqual(await modele.analyser(image('chat')), await modele.analyser(image('chat')));
});

test('les pixels sont ramenés entre -1 et 1, sans le canal alpha', () => {
  const data = new Uint8Array(224 * 224 * 4);
  data.set([0, 255, 0, 255]);
  const entree = preparerEntree({ width: 224, height: 224, data });
  assert.equal(entree.length, 224 * 224 * 3);
  assert.deepEqual([...entree.slice(0, 4)], [-1, 1, -1, -1]);
  assert.throws(() => preparerEntree({ width: 10, height: 10, data }), /224/);
});

test('une classe apprise avec une vraie photo est reconnue', async () => {
  const chat = (await modele.analyser(image('chat'))).empreinte;
  const cafe = (await modele.analyser(image('cafe'))).empreinte;
  const memoire = apprendre(apprendre([], 'Mon chat', chat), 'Mon café', cafe);
  assert.equal(reconnaitre(memoire, chat)[0].label, 'Mon chat');
  assert.equal(reconnaitre(memoire, cafe)[0].label, 'Mon café');
});

test('apprendre une classe ne modifie pas les autres', () => {
  const avant = apprendre(apprendre([], 'A', [1, 0, 0]), 'B', [0, 1, 0]);
  const apres = apprendre(avant, 'C', [0, 0, 1]);
  assert.deepEqual(apres.slice(0, 2), avant);
  assert.equal(avant.length, 2);
});

test('la moyenne tient compte de toutes les photos, sans distinguer la casse du nom', () => {
  let m: Memoire = [];
  for (const e of [[2, 0], [0, 5], [0, 1], [3, 0]]) m = apprendre(m, m.length ? ' vis ' : 'Vis', e);
  assert.equal(m.length, 1);
  assert.equal(m[0].photos, 4);
  m[0].moyenne.forEach((x) => assert.ok(Math.abs(x - 0.5) < 1e-9));
  assert.deepEqual(oublier(m, 'VIS'), []);
});

test('il faut un nom, et deux classes pour comparer', () => {
  assert.throws(() => apprendre([], '  ', [1]), /nom/);
  assert.deepEqual(reconnaitre(apprendre([], 'A', [1, 0]), [1, 0]), []);
});

test('les scores font 1 au total et une mémoire abîmée est ignorée', () => {
  const m = apprendre(apprendre([], 'A', [1, 0]), 'B', [0, 1]);
  const total = reconnaitre(m, [1, 0.5]).reduce((s, x) => s + x.confidence, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
  assert.deepEqual(lireMemoire(JSON.stringify(m)), m);
  assert.deepEqual(lireMemoire('{oups'), []);
  assert.deepEqual(lireMemoire('[{"nom":"A"}, null]'), []);
});
