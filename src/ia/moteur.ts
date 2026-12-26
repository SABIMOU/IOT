import * as tf from '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-cpu';

/** TensorFlow.js ne connaît que le navigateur et Node : on lui décrit ici le téléphone. */
class PlateformeMobile {
  fetch(url: string, options?: RequestInit) { return fetch(url, options); }
  now() { return Date.now(); }
  encode(texte: string) { return new TextEncoder().encode(texte); }
  decode(octets: Uint8Array) { return new TextDecoder().decode(octets); }
  setTimeoutCustom(fonction: () => void, delai: number) { setTimeout(fonction, delai); }
  isTypedArray(a: unknown): a is Float32Array | Int32Array | Uint8Array | Uint8ClampedArray {
    return a instanceof Float32Array || a instanceof Int32Array
      || a instanceof Uint8Array || a instanceof Uint8ClampedArray;
  }
}

/** Sur téléphone, le calcul se fait en JavaScript, sans module natif : il marche dans Expo Go. */
export async function demarrerMoteur(): Promise<string> {
  if (!tf.env().platform) tf.env().setPlatform('mobile', new PlateformeMobile());
  await tf.setBackend('cpu');
  await tf.ready();
  return tf.getBackend();
}
