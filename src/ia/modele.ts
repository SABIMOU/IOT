import * as tf from '@tensorflow/tfjs-core';
import { io } from '@tensorflow/tfjs-core';
import { LayersModel, loadLayersModel, model, SymbolicTensor } from '@tensorflow/tfjs-layers';

export const COTE = 224;

/** Couche dont la sortie résume l'image en 512 nombres, avant le classement final. */
const COUCHE_EMPREINTE = 'global_average_pooling2d_1';

export type Pixels = { width: number; height: number; data: Uint8Array };
export type Prediction = { label: string; confidence: number };
export type Analyse = { predictions: Prediction[]; empreinte: number[] };

export type ModeleEmbarque = {
  modelTopology: unknown;
  weightSpecs: unknown[];
  weightData: string;
};

function octetsDepuisBase64(texte: string): ArrayBuffer {
  const binaire = atob(texte);
  const octets = new Uint8Array(binaire.length);
  for (let i = 0; i < binaire.length; i++) octets[i] = binaire.charCodeAt(i);
  return octets.buffer;
}

/** Retire le canal alpha et ramène chaque couleur entre -1 et 1, comme à l'entraînement. */
export function preparerEntree({ width, height, data }: Pixels): Float32Array {
  if (width !== COTE || height !== COTE) {
    throw new Error(`Image attendue en ${COTE}×${COTE}, reçue en ${width}×${height}`);
  }
  const entree = new Float32Array(COTE * COTE * 3);
  for (let i = 0, j = 0; j < entree.length; i += 4) {
    entree[j++] = data[i] / 127.5 - 1;
    entree[j++] = data[i + 1] / 127.5 - 1;
    entree[j++] = data[i + 2] / 127.5 - 1;
  }
  return entree;
}

/** MobileNet v1 : reconnaît 1000 classes et fournit l'empreinte utilisée pour apprendre les tiennes. */
export class Modele {
  private constructor(private reseau: LayersModel, private labels: string[]) {}

  static async charger(source: ModeleEmbarque, labels: string[]): Promise<Modele> {
    const complet = await loadLayersModel(io.fromMemory({
      modelTopology: source.modelTopology as {},
      weightSpecs: source.weightSpecs as io.WeightsManifestEntry[],
      weightData: octetsDepuisBase64(source.weightData),
    }));
    const reseau = model({
      inputs: complet.inputs,
      outputs: [complet.outputs[0], complet.getLayer(COUCHE_EMPREINTE).output as SymbolicTensor],
    });
    return new Modele(reseau, labels);
  }

  async analyser(pixels: Pixels, combien = 5): Promise<Analyse> {
    const [scores, empreinte] = tf.tidy(() => {
      const entree = tf.tensor4d(preparerEntree(pixels), [1, COTE, COTE, 3]);
      return this.reseau.predict(entree) as tf.Tensor[];
    });
    try {
      const [valeurs, resume] = await Promise.all([scores.data(), empreinte.data()]);
      const predictions = Array.from(valeurs, (confidence, i) => ({ label: this.labels[i], confidence }))
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, combien);
      return { predictions, empreinte: Array.from(resume) };
    } finally {
      tf.dispose([scores, empreinte]);
    }
  }
}
