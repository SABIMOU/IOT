# 📱 IoT Image Classifier

Application mobile **React Native / Expo** pour classifier des images en temps réel avec un modèle **TensorFlow Lite** — tout s'exécute localement sur l'appareil, sans connexion internet.

Projet réalisé dans le cadre du cours **Continual, Online and Lifelong Learning for IoT** — Université de Rouen Normandie.

---

## ✨ Fonctionnalités

- 📷 Import d'images depuis la galerie
- ⚡ Inférence TFLite locale (edge, pas de cloud)
- 📊 Affichage du top-5 des classes avec barres de confiance animées
- 🌙 Interface dark theme IoT
- 🌐 Compatible web, Android et iOS

---

## 🚀 Lancer le projet

### Prérequis
- [Node.js](https://nodejs.org) version 18 ou plus
- npm

### Installation

```bash
# Cloner le repo
git clone https://github.com/SABIMOU/IOT.git
cd IOT

# Installer les dépendances
npm install

# Lancer en mode web
npx expo start --web
```

L'app s'ouvre automatiquement sur **http://localhost:8081**

### Lancer sur Android

```bash
# Installer Expo Go sur ton téléphone (Play Store)
npx expo start
# Scanner le QR code avec Expo Go
```

---

## 🧠 Ajouter ton modèle TFLite

1. Place ton fichier modèle dans `assets/model.tflite`
2. Crée le fichier de labels `assets/labels.txt` (une classe par ligne) :
```
Chat
Chien
Oiseau
Voiture
...
```
3. Modifie la constante `LABELS` dans `App.tsx` avec tes classes

### Convertir un modèle Keras en TFLite (Python)

```python
import tensorflow as tf

model = tf.keras.models.load_model('mon_modele.h5')
converter = tf.lite.TFLiteConverter.from_keras_model(model)
converter.optimizations = [tf.lite.Optimize.DEFAULT]
tflite_model = converter.convert()

with open('model.tflite', 'wb') as f:
    f.write(tflite_model)
```

---

## 📁 Structure du projet

```
IOT/
├── App.tsx              ← Application principale + UI
├── assets/
│   ├── model.tflite     ← Ton modèle TFLite (à ajouter)
│   └── labels.txt       ← Tes labels (à ajouter)
├── app.json             ← Configuration Expo
└── package.json         ← Dépendances
```

---

## 📦 Dépendances principales

| Package | Rôle |
|---------|------|
| `expo` | Framework mobile |
| `expo-image-picker` | Accès galerie / caméra |
| `expo-linear-gradient` | UI gradient |
| `react-native-web` | Support navigateur web |

---

## 🔗 Lien avec les cours

| Concept | Application |
|---------|-------------|
| Edge Deployment | Inférence TFLite 100% locale |
| Continual Learning | Le modèle peut être mis à jour sans réentraîner depuis zéro |
| Self-Adaptive IoT | L'app peut déclencher une adaptation si la confiance est trop faible |
| Federated Learning | Les updates locaux peuvent être remontés vers un serveur FL |

---
