# Classifieur d'images avec apprentissage continu

Application React Native / Expo qui reconnaît le contenu d'une photo et à qui on peut apprendre de nouvelles classes en quelques exemples. Tout le calcul se fait sur l'appareil : aucune photo n'est envoyée.

Projet réalisé dans le cadre du cours *Continual, Online and Lifelong Learning for IoT*, Université de Rouen Normandie.

<img src="docs/capture.jpg" width="320" alt="Une photo de tournesol reconnue après apprentissage de quatre classes">

## Fonctionnement

1. **Reconnaissance.** MobileNet v1 (alpha 0,50, entraîné par Google sur ImageNet) tourne avec TensorFlow.js et propose cinq classes parmi 1000, avec leurs noms anglais. Le modèle est embarqué dans `assets/mobilenet.json`, avec des poids ramenés à 16 bits (2,7 Mo).
2. **Apprentissage.** Le réseau produit aussi une empreinte de 512 nombres par image. Pour chaque classe apprise, l'application garde la moyenne des empreintes de ses photos, puis choisit la classe la plus proche (*nearest class mean*). Ajouter une classe ne modifie pas les autres, donc rien n'est oublié, et aucune photo n'est conservée.

## Résultats mesurés

Cinq fleurs du jeu [flower_photos](https://www.tensorflow.org/datasets/catalog/tf_flowers), 40 photos de test par classe, jamais montrées pendant l'apprentissage. Le hasard donnerait 20 %.

| Photos apprises par classe | 1 | 5 | 10 | 20 |
|---|---|---|---|---|
| Justesse | 50,5 % | 59,0 % | 59,0 % | 73,5 % |

Classes apprises l'une après l'autre, 20 photos chacune, justesse sur toutes les classes déjà vues :

| Nombre de classes | 2 | 3 | 4 | 5 |
|---|---|---|---|---|
| Moyennes par classe (l'application) | 81,3 % | 82,5 % | 77,5 % | 73,5 % |
| Classifieur entraîné par gradient sur la dernière classe seulement | 50,0 % | 33,3 % | 25,0 % | 20,0 % |

La deuxième ligne montre l'oubli catastrophique : ce classifieur ne reconnaît plus que la dernière classe apprise.

Pour refaire la mesure (environ trois minutes) :

```bash
curl -O https://storage.googleapis.com/download.tensorflow.org/example_images/flower_photos.tgz
tar xzf flower_photos.tgz
npx tsx scripts/evaluer.ts flower_photos
```

## Lancer

Il faut Node.js 20 ou plus.

```bash
npm ci
npx expo start --web   # dans le navigateur
npx expo start         # sur téléphone, avec une version d'Expo Go compatible SDK 54
npm test               # 8 tests, dont la reconnaissance de vraies photos
npm run typecheck
```

## Organisation

| Fichier | Rôle |
|---|---|
| `App.tsx` | Écran |
| `src/ia/modele.ts` | Chargement de MobileNet, prédictions et empreinte |
| `src/ia/apprentissage.ts` | Apprentissage continu, sans dépendance |
| `src/ia/image.ts` | Découpe et lecture des pixels |
| `src/ia/moteur.ts`, `moteur.web.ts` | Calcul sur téléphone et dans le navigateur |
| `scripts/` | Préparation du modèle et évaluation |

## Limites

- Vérifié dans Chrome, où le calcul passe par WebGL. L'application se compile pour Android, mais n'a pas encore été essayée sur un téléphone.
- Sur téléphone, le calcul se fait en JavaScript pour rester compatible avec Expo Go. Dans Hermes, le moteur JavaScript de React Native, une analyse a pris 6 secondes sur un serveur : il faut s'attendre à plusieurs secondes. Un module natif comme `react-native-fast-tflite` serait bien plus rapide, au prix d'une compilation dédiée.
- MobileNet 0,50 est un petit modèle : il se trompe souvent sur les sujets inhabituels. Il ne connaît par exemple pas le tournesol, qu'il faut lui apprendre.

## Crédits

MobileNet et ses poids : Google, licence Apache 2.0. Images de test : scikit-image, domaine public. Photo de la capture : voir `docs/CREDITS.md`.
