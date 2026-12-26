import * as tf from '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-cpu';
import '@tensorflow/tfjs-backend-webgl';

/** Dans le navigateur, on utilise la carte graphique si elle est disponible. */
export async function demarrerMoteur(): Promise<string> {
  if (!(await tf.setBackend('webgl').catch(() => false))) await tf.setBackend('cpu');
  await tf.ready();
  return tf.getBackend();
}
