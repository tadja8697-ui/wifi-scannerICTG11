# WiFi Scanner G11 — Documentation complète du projet

## 1. Vue d'ensemble

**wifi-scannerg11** est une bibliothèque React Native de type **TurboModule** qui permet de scanner les réseaux WiFi environnants sur Android. Elle est construite avec la **New Architecture** de React Native (TurboModules + JSI + Hermes), ce qui signifie que la communication entre JavaScript et le code natif se fait directement sans passer par le Bridge asynchrone classique.

Le projet est un **monorepo Yarn Workspaces** :
- La **bibliothèque** (`wifi-scannerg11`) à la racine
- Une **application exemple** (`wifi-scannerg11-example`) dans `example/`

**Stack technique :**
- React Native **0.85.0**
- React **19.2.3**
- Kotlin **2.0.21**
- Android Gradle Plugin **8.12.0**
- Hermes (moteur JS)
- Builder Bob **0.63.0** (template `turbo-module`)

---

## 2. Création du projet

Le projet a été initialisé avec **create-react-native-library** (Builder Bob) :

```bash
npx create-react-native-library@latest wifi-scannerg11 \
  --type turbo-module \
  --languages kotlin-objc
```

Cela a généré automatiquement :
- La structure de dossiers (library + example)
- Les fichiers de configuration (package.json, tsconfig, gradle, etc.)
- Le squelette du TurboModule (spec TS, module Kotlin, package Kotlin)
- Les outils de dev (ESLint, Jest, Lefthook, release-it)

---

## 3. Structure du projet

```
wifi-scannerICTG11/
├── src/                          ← Code JavaScript/TypeScript de la bibliothèque
│   ├── NativeWifiScannerg11.ts   ← Spec TurboModule (contrat JS ↔ natif)
│   └── index.tsx                 ← Point d'entrée public de la bibliothèque
│
├── android/                      ← Code natif Android de la bibliothèque
│   ├── src/main/java/com/wifiscannerg11/
│   │   ├── NativeWifiScannerg11Spec.kt   ← Classe abstraite (contrat côté Kotlin)
│   │   ├── WifiScannerg11Module.kt       ← Implémentation réelle des méthodes
│   │   └── WifiScannerg11Package.kt      ← Enregistrement du module auprès de React
│   ├── src/main/AndroidManifest.xml      ← Permissions Android requises
│   └── build.gradle                      ← Configuration de build de la bibliothèque
│
├── example/                      ← Application de démonstration
│   ├── src/App.tsx               ← Interface utilisateur React Native
│   ├── android/                  ← Projet Android de l'app exemple
│   │   ├── settings.gradle       ← Inclut la bibliothèque comme projet Gradle
│   │   ├── app/build.gradle      ← Dépendances de l'app (inclut la lib)
│   │   └── app/src/main/
│   │       ├── AndroidManifest.xml  ← Permissions finales de l'APK
│   │       └── java/.../MainApplication.kt  ← Enregistre WifiScannerg11Package
│   └── package.json              ← Config codegen de l'app exemple
│
├── lib/                          ← Build compilé (module JS + types TS)
├── package.json                  ← Config de la bibliothèque + codegen
├── react-native.config.js        ← Config d'autolinking pour react-native CLI
└── turbo.json                    ← Config Turborepo (cache de build)
```

---

## 4. Comment fonctionne le pont JS ↔ Natif

### 4.1 Le flux d'un appel de méthode

```
┌─────────────────────────────────────────────────────────────────┐
│  JAVASCRIPT (React Native / Hermes)                             │
│                                                                 │
│  App.tsx                                                        │
│    ↓                                                            │
│  WifiScannerg11.startScan()          ← index.tsx                │
│    ↓                                                            │
│  TurboModuleRegistry.getEnforcing('WifiScannerg11')             │
│    ↓                     ← NativeWifiScannerg11.ts (Spec)       │
├─────────────────────────────────────────────────────────────────┤
│  C++ (JSI - JavaScript Interface)     ← Généré par codegen      │
│                                                                 │
│  WifiScannerg11Spec_ModuleProvider()                            │
│    if (moduleName == "WifiScannerg11")                          │
│      return NativeWifiScannerg11SpecJSI(params)                 │
│    ↓                                                            │
├─────────────────────────────────────────────────────────────────┤
│  KOTLIN (Android natif)                                         │
│                                                                 │
│  WifiScannerg11Module.startScan(promise)                        │
│    ↓ WifiManager.startScan()                                    │
│    ↓ BroadcastReceiver → SCAN_RESULTS_AVAILABLE                 │
│    ↓ buildScanResults() → WritableArray                         │
│    ↓ promise.resolve(results)                                   │
│    ↓                                                            │
├─────────────────────────────────────────────────────────────────┤
│  Retour vers JS via le Promise (résolu en WifiNetwork[])        │
└─────────────────────────────────────────────────────────────────┘
```

### 4.2 Les 3 couches expliquées

**Couche 1 — Spec TypeScript (`src/NativeWifiScannerg11.ts`)**

C'est le **contrat** qui définit l'interface entre JS et natif. Elle déclare :
- Les **types de données** (`WifiNetwork`, `WifiState`)
- Les **méthodes disponibles** (`startScan`, `getConnectedNetwork`, etc.)
- L'enregistrement via `TurboModuleRegistry.getEnforcing('WifiScannerg11')`

Quand React Native démarre, le **codegen** lit ce fichier et génère :
- Du code **C++** (bindings JSI) pour le pont direct JS ↔ natif
- Du code **Java** (spec auto-générée) — bien qu'on utilise notre spec manuelle ici

**Couche 2 — Spec Kotlin (`NativeWifiScannerg11Spec.kt`)**

Classe abstraite qui :
- Étend `ReactContextBaseJavaModule` (module React Native de base)
- Implémente `TurboModule` (pour la New Architecture)
- Définit le nom `"WifiScannerg11"` (utilisé pour le lookup)
- Déclare les méthodes abstraites que le module concret doit implémenter

**Couche 3 — Module Kotlin (`WifiScannerg11Module.kt`)**

L'implémentation concrète qui :
- Étend `NativeWifiScannerg11Spec`
- Utilise les APIs Android (`WifiManager`, `ConnectivityManager`, `BroadcastReceiver`)
- Convertit les données Android en types React Native (`WritableArray`, `WritableMap`)
- Résout/rejette les `Promise` pour renvoyer les résultats à JS

### 4.3 L'enregistrement du module

**`WifiScannerg11Package.kt`** est le "point d'entrée" qui dit à React Native :
- "Il existe un module nommé `WifiScannerg11`"
- "Sa classe est `com.wifiscannerg11.WifiScannerg11Module`"
- "C'est un TurboModule" (`isTurboModule = true`)

Ce package est ajouté manuellement dans **`MainApplication.kt`** :

```kotlin
PackageList(this).packages.apply {
  add(WifiScannerg11Package())  // ← Enregistrement manuel
}
```

### 4.4 Le lien Gradle (comment la lib est incluse dans l'app)

Dans **`settings.gradle`** de l'app exemple :
```gradle
include ':wifi-scannerg11'
project(':wifi-scannerg11').projectDir = new File(rootDir, '../../android')
```
→ Dit à Gradle : "Le module `wifi-scannerg11` pointe vers le dossier `../../android`"

Dans **`app/build.gradle`** de l'app exemple :
```gradle
implementation project(':wifi-scannerg11')
```
→ Ajoute la bibliothèque comme dépendance de l'application

### 4.5 La configuration codegen

Dans **`package.json`** de l'app exemple :
```json
"codegenConfig": {
  "name": "WifiScannerg11Spec",
  "type": "modules",
  "jsSrcsDir": "../src",                    // ← IMPORTANT : pointe vers le src de la lib
  "android": {
    "javaPackageName": "com.wifiscannerg11"
  }
}
```

**Pourquoi `"../src"` et pas `"src"` ?**
Le codegen tourne depuis le dossier `example/`, mais le fichier spec (`NativeWifiScannerg11.ts`) est dans le `src/` de la **bibliothèque parente**, pas dans celui de l'example. Si on met `"src"`, le codegen ne trouve rien et génère des bindings C++ vides (qui retournent `nullptr`), ce qui cause l'erreur `TurboModuleRegistry.getEnforcing: 'WifiScannerg11' could not be found`.

---

## 5. Fonctionnalités implémentées

### 5.1 Scanner les réseaux WiFi (`startScan`)

**Côté Kotlin :**
1. Enregistre un `BroadcastReceiver` qui écoute `SCAN_RESULTS_AVAILABLE_ACTION`
2. Lance le scan via `wifiManager.startScan()`
3. Quand Android a fini de scanner, le receiver est déclenché
4. Les résultats sont triés par puissance du signal (le plus fort en premier)
5. Chaque réseau est enrichi avec : fréquence, canal, sécurité, label de signal
6. Le `Promise` est résolu avec le tableau de résultats
7. Un timeout de 15 secondes rejette automatiquement si le scan ne répond pas

**Côté JS :** Retourne un `Promise<WifiNetwork[]>` avec toutes les infos de chaque réseau.

### 5.2 Réseau connecté (`getConnectedNetwork`)

Utilise `ConnectivityManager` pour obtenir les capacités du réseau actif. Si c'est du WiFi, extrait les infos via `WifiInfo` (SSID, BSSID, RSSI, fréquence, etc.). Retourne `null` si pas connecté en WiFi.

### 5.3 WiFi activé ? (`isWifiEnabled`)

Simple appel à `wifiManager.isWifiEnabled`. Retourne `true` ou `false`.

### 5.4 Labels de puissance du signal

| RSSI (dBm) | Label      | Barres visuelles |
|-----------|------------|------------------|
| ≥ -50     | Excellent  | 4 barres (vert)  |
| ≥ -60     | Good       | 3 barres (vert)  |
| ≥ -70     | Fair       | 2 barres (orange)|
| < -70     | Weak       | 1 barre (rouge)  |

### 5.5 Tri par puissance

Les résultats sont automatiquement triés par ordre décroissant de RSSI via `sortedByDescending { it.level }`.

### 5.6 Formatage des fréquences

| Fréquence (MHz) | Label affiché |
|-----------------|---------------|
| 2400 - 2500     | 2.4 GHz       |
| 5000 - 5900     | 5 GHz         |
| 5925 - 7125     | 6 GHz         |
| Autre           | `xxx MHz`     |

### 5.7 Détection du type de sécurité

Analyse la chaîne `capabilities` retournée par Android :
- Contient "WPA3" → WPA3
- Contient "WPA2" → WPA2
- Contient "WPA" → WPA
- Contient "WEP" → WEP
- Contient "ESS" (sans encryption) → Open
- Sinon → Unknown

### 5.8 Timeout de scan (15 secondes)

Un `Handler` avec `postDelayed` rejette le Promise après 15 secondes si aucun résultat n'est reçu. Le `BroadcastReceiver` est automatiquement désenregistré.

### 5.9 Interface utilisateur améliorée

- **Barres de signal** visuelles (4 hauteurs, couleurs conditionnelles)
- **Badges de sécurité** (🔒 sécurisé / 🔓 ouvert)
- **Carte "Connecté à"** en vert avec les détails du réseau actif
- **Statut WiFi** (Activé / Désactivé / Enabling / Disabling)
- **Compteur de scans** et nombre de réseaux détectés

### 5.10 Moniteur WiFi (`startWifiStateListener` / `stopWifiStateListener`)

**Côté Kotlin :** Enregistre un `BroadcastReceiver` sur `WIFI_STATE_CHANGED_ACTION`. Quand l'état du WiFi change (on/off/enabling/disabling), le receiver met à jour les `SharedPreferences`.

**Côté JS :** Comme les TurboModules ne supportent pas l'EventEmitter classique (`DeviceEventManagerModule` n'existe pas dans la New Architecture), l'app fait du **polling** toutes les 2 secondes via `getWifiState()` quand le listener est actif.

### 5.11 Résultats en cache (`getScanResults`)

Retourne les derniers résultats de scan disponibles dans le cache Android (`wifiManager.scanResults`) sans déclencher un nouveau scan. Utile pour afficher rapidement les réseaux connus.

### 5.12 Calcul des canaux WiFi

```kotlin
// 2.4 GHz : canal = (fréquence - 2407) / 5
// 5 GHz   : canal = (fréquence - 5000) / 5
```

---

## 6. Permissions Android

Le scan WiFi sur Android nécessite plusieurs permissions selon la version :

| Permission | Quand | Pourquoi |
|-----------|-------|----------|
| `ACCESS_WIFI_STATE` | Toujours | Lire les résultats de scan |
| `CHANGE_WIFI_STATE` | Toujours | Déclencher un scan |
| `ACCESS_FINE_LOCATION` | Android 10+ | Requis par Google pour les scans WiFi |
| `ACCESS_COARSE_LOCATION` | Android 10+ | Fallback location |
| `NEARBY_WIFI_DEVICES` | **Android 13+ (API 33)** | **Nouvelle permission obligatoire pour voir TOUS les réseaux** |

**Point important :** Sans `NEARBY_WIFI_DEVICES` sur Android 13+, `startScan()` ne retourne que les réseaux auxquels le téléphone s'est **déjà connecté**. Avec cette permission (et le flag `neverForLocation`), on obtient **tous les réseaux WiFi environnants**.

L'app demande dynamiquement les permissions au runtime :
- Android 13+ : d'abord `NEARBY_WIFI_DEVICES`, puis `ACCESS_FINE_LOCATION`
- Android 10-12 : uniquement `ACCESS_FINE_LOCATION`

---

## 7. Problèmes résolus pendant le développement

### 7.1 Erreur `TurboModuleRegistry.getEnforcing: 'WifiScannerg11' could not be found`

**3 causes combinées :**

1. **Spec Kotlin manquante :** `NativeWifiScannerg11Spec.kt` n'implémentait pas l'interface `TurboModule`. Sans elle, React Native ne reconnaissait pas le module comme un TurboModule.

2. **Codegen jsSrcsDir incorrect :** Le `codegenConfig.jsSrcsDir` de l'app exemple pointait vers `"src"` (le dossier src de l'app) au lieu de `"../src"` (le dossier src de la bibliothèque). Résultat : le codegen ne trouvait pas `NativeWifiScannerg11.ts` et générait des bindings C++ vides qui retournaient toujours `nullptr`.

3. **Bibliothèque non linkée :** La bibliothèque n'était pas dans les dépendances de l'app exemple. Ajout manuel dans `settings.gradle` + `app/build.gradle` + enregistrement dans `MainApplication.kt`.

### 7.2 Crash au scan (`DeviceEventManagerModule` introuvable)

Le code utilisait `DeviceEventManagerModule.RCTDeviceEventEmitter` pour émettre des événements. Ce module est un **module legacy du Bridge** qui n'existe pas dans la New Architecture (TurboModules). Solution : supprimer l'émission d'événements et utiliser des appels directs (Promise) + polling pour le listener WiFi.

### 7.3 Seuls les réseaux déjà connectés s'affichaient

Sur Android 13+, la permission `NEARBY_WIFI_DEVICES` est nécessaire pour scanner tous les réseaux. Sans elle, Android filtre les résultats et ne montre que les réseaux connus. Ajout de la permission dans les manifests + demande au runtime.

### 7.4 Daemon Kotlin qui crash

Le Kotlin compile daemon a des problèmes de connexion sur certaines machines (GC auto-selection). Le build utilise automatiquement un fallback (compilation sans daemon). Ce n'est pas une erreur du code, juste un warning de l'environnement.

---

## 8. Comment lancer le projet

```bash
# 1. Installer les dépendances
yarn install

# 2. Lancer l'app sur Android (avec un téléphone connecté en USB debugging)
cd example && npx react-native run-android

# 3. Lancer Metro bundler si pas auto-démarré
cd example && npx react-native start
```

**Prérequis :**
- Android SDK (API 34)
- JDK 17
- Node.js ≥ 22.11.0
- Yarn 4.11.0
- Un téléphone Android avec USB debugging activé

---

## 9. APIs publiques de la bibliothèque

```typescript
import WifiScannerg11, {
  startScan,           // Lance un scan WiFi complet
  getConnectedNetwork, // Récupère le réseau actuellement connecté
  isWifiEnabled,       // Vérifie si le WiFi est activé
  startWifiStateListener, // Démarre le moniteur d'état WiFi
  stopWifiStateListener,  // Arrête le moniteur
  getWifiState,        // Obtient l'état détaillé du WiFi
  getScanResults,      // Récupère les résultats en cache
  getSignalStrengthLabel, // Convertit RSSI → "Excellent/Good/Fair/Weak"
  getSignalBars,       // Convertit RSSI → nombre de barres (1-4)
} from 'wifi-scannerg11';

// Types exportés
type WifiNetwork = {
  SSID: string;           // Nom du réseau
  BSSID: string;          // Adresse MAC du point d'accès
  rssi: number;           // Puissance du signal (dBm, ex: -65)
  frequency: number;      // Fréquence brute (ex: 2437)
  frequencyLabel: string; // "2.4 GHz", "5 GHz", etc.
  channel: number;        // Canal WiFi (ex: 6)
  capabilities: string;   // Chaîne brute des capacités
  security: string;       // "WPA2", "WPA3", "Open", etc.
  signalStrength: string; // "Excellent", "Good", "Fair", "Weak"
};

type WifiState = {
  state: number;    // Code d'état Android
  enabled: boolean; // WiFi actif ?
  label: string;    // "Enabled", "Disabled", "Enabling", "Disabling"
};
```

---

## 10. Points d'architecture clés

### Pourquoi une spec manuelle et pas le codegen auto ?

Le codegen de React Native peut générer automatiquement la spec Kotlin à partir du fichier TypeScript. Cependant, pour que ça fonctionne, il faut :
- Le plugin `com.facebook.react` dans le `build.gradle` de la bibliothèque
- Un `react {}` block configuré correctement

Dans notre cas, on a choisi une **spec manuelle** (`NativeWifiScannerg11Spec.kt`) qui implémente directement `TurboModule`. C'est plus simple à déboguer et ne dépend pas du codegen Java (uniquement du codegen C++ pour les bindings JSI).

### Pourquoi un linking manuel et pas l'autolinking ?

L'autolinking de React Native (`react-native config`) nécessite que la bibliothèque soit installée via npm/yarn dans `node_modules`. Comme on utilise un workspace Yarn avec `workspace:*`, l'autolinking peut échouer si l'installation réseau ne fonctionne pas. Le linking manuel dans `settings.gradle` + `MainApplication.kt` est plus fiable en développement.

### Pourquoi pas d'EventEmitter ?

Dans la New Architecture, `DeviceEventManagerModule` (le module legacy pour émettre des événements du natif vers JS) n'est pas disponible via `getJSModule()`. Les TurboModules utilisent un système différent pour les événements qui nécessite le codegen complet. Pour rester simple, on utilise :
- Des **Promises** pour les appels directs (scan, getConnected, etc.)
- Du **polling** pour le moniteur WiFi (appel toutes les 2s quand actif)
