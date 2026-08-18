# ⛺ Terres Brisées — simulateur de colonie

Un jeu de gestion de colonie inspiré de RimWorld, jouable entièrement dans le navigateur.
Fondez un camp, gérez des colons dotés d'un **ADN**, de **traits de caractère**, d'une **mémoire**
et d'un **âge**, chassez la faune en suivant ses **traces**, explorez une carte de **512×512 cases**
couverte de **brouillard de guerre**, exploitez des **mines** (5 roches + 5 minerais),
forgez des **outils** et des **moyens de transport** (sac à dos, chariot, camion, **train**),
tracez des **chemins, routes et rails**, faites pousser des **familles**… et survivez aux hivers.

---

## ✨ Fonctionnalités

| Catégorie | Contenu |
|---|---|
| ⏱ Temps | 1 jour = 2 h réelles (jour 1 h 40 + nuit 20 min), vitesses ×1/×2/×3/×6, pause |
| 🚀 Rythme | Colons 5× plus rapides, travaux 5× plus vite, besoins qui baissent très lentement |
| 🧬 ADN & caractère | 16 traits génétiques transmissibles, 4 tempéraments, mémoire qui s'estompe |
| 👶 Âge & familles | Couples, grossesses, enfants qui grandissent et **héritent de l'XP des parents** |
| 🗺 Monde | Carte 512×512, forêts denses, champs de roche, brouillard de guerre |
| ⛺ Territoire | Totems de camp (cercles **obligatoires**), miradors qui agrandissent le territoire |
| 🐾 Chasse | 5 animaux (lièvre, daim, sanglier, loup, ours), traces au sol qui s'estompent |
| ⛏ Ressources | Bois, repas, 5 types de pierres, 5 minerais régionaux, acier |
| 🔨 Outils | 5 outils forgeables qui accélèrent coupe, minage, construction, agriculture |
| 🛤 Voies | Chemins (+60 %), routes (+120 %), rails (+200 %) : on y circule vite **sans se fatiguer** |
| 🚂 Transport | Sacs à dos, chariots, camions (jusqu'à 160 unités/voyage) et **trains autonomes** entre les gares reliées par des rails |
| 🏗 Construction | 38 bâtiments + arbre de 5 technologies |
| 📦 Économie | Entrepôt améliorable (300 → 600 → 1000), richesse, chronique |

---

## 📋 Prérequis

- **Node.js 18 ou plus récent** (avec npm inclus)
- ~300 Mo d'espace disque
- Un navigateur moderne (Chrome, Firefox, Edge…)

---

## 🐧 Installation sous Linux

### 1. Installer Node.js

**Ubuntu / Debian / Mint :**
```bash
# Node.js 20 LTS (recommandé)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

**Fedora / Arch (dépôts officiels) :**
```bash
sudo dnf install nodejs npm        # Fedora
sudo pacman -S nodejs npm          # Arch
```

Vérification :
```bash
node -v    # doit afficher v18 ou plus
npm -v
```

### 2. Récupérer et lancer le jeu

```bash
# si le projet est sur GitHub :
git clone https://github.com/VOTRE-PSEUDO/terres-brisees.git
cd terres-brisees

# installer les dépendances (une seule fois)
npm install

# lancer en développement
npm run dev
```

Ouvrez **http://localhost:5173** (ou l'adresse affichée dans le terminal).
Arrêt : `Ctrl + C`.

### 3. Version compilée

```bash
npm run build          # crée le dossier dist/
npx serve dist         # sert le jeu sur http://localhost:3000
```

### Problèmes fréquents Linux

- **`Port 3000 is already in use`** → `fuser -k 3000/tcp` puis relancez, ou `npm run dev -- --port 5173`.
- **Erreurs de permissions npm** → `sudo chown -R $USER ~/.npm`.
- **Chemins avec espaces** → déplacez le projet vers un dossier sans espaces.

---

## 🪟 Installation sous Windows

### 1. Installer Node.js

- Téléchargez l'installateur **LTS** depuis https://nodejs.org et suivez l'assistant
  (ou, dans PowerShell : `winget install OpenJS.NodeJS.LTS`).
- Vérifiez dans **PowerShell** ou **CMD** : `node -v` puis `npm -v`.

### 2. Récupérer et lancer le jeu

Ouvrez **PowerShell** dans le dossier du projet (Maj + clic droit → « Ouvrir la fenêtre PowerShell ici ») :

```powershell
# si le projet est sur GitHub :
git clone https://github.com/VOTRE-PSEUDO/terres-brisees.git
cd terres-brisees

# installer les dépendances (une seule fois)
npm install

# lancer en développement
npm run dev
```

Ouvrez **http://localhost:5173** dans votre navigateur. Arrêt : `Ctrl + C`.

### 3. Version compilée

```powershell
npm run build
npx serve dist
```

Puis ouvrez http://localhost:3000.

### Problèmes fréquents Windows

- **Scripts interdits (« execution policy »)** → exécutez une fois :
  `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`
- **Port occupé** → `npm run dev -- --port 5173`
- **npm non reconnu** → redémarrez le terminal après installation de Node.js.

---

## 🕹 Mode d'emploi (en jeu)

### Contrôles

| Action | Commande |
|---|---|
| Déplacer la caméra | Glisser la souris · ZQSD / WASD / flèches |
| Zoomer | Molette |
| Construire | Onglet **Construire**, puis clic (glisser pour tracer murs/sols/parcelles) |
| Améliorer totem / mirador / entrepôt | Clic sur le bâtiment → bouton **Améliorer** |
| Annuler un outil / quitter | Clic droit ou Échap |
| Pause · Vitesses | Espace · touches 1 / 2 / 3 / 4 |
| Rappeler les colons au camp | Bouton **Rappeler** (barre du haut) |
| Forger un outil / un moyen de transport | Onglet **Construire** → bandeaux « Forge — outils » et « Forge — transports » (nécessite une forge construite) |

### Le cercle de la vie (règles essentielles)

1. **Le camp démarre équipé** : un totem, un mirador et une zone de stockage sont déjà construits.
2. **Les colons ne sortent JAMAIS des cercles** des totems (or) et miradors (turquoise).
   Pour agrandir le territoire, construisez un mirador en lisière ou améliorez le totem (rayon 10 → 14 → 18).
3. **Le brouillard** masque la carte : il se dissipe au passage des colons et autour des miradors (vision 16 → 22 → 28).
4. **Traces** : colons et animaux laissent des empreintes qui s'estompent. Les chasseurs suivent les
   pistes animales ; la nuit, les colons isolés suivent leurs propres traces pour rentrer au camp.
5. **Chasse** : activez la priorité ⚔ Chasse. Les animaux (lièvre, daim, sanglier, loup, ours)
   fuient quand on approche — les pièges et les tourelles aident beaucoup.
6. **Aucun état inactif** : un colon sans tâche explore le brouillard du territoire ou patrouille le camp.
7. **Entrepôt** : quand il est plein, plus rien n'est entreposé — améliorez-le (300 → 600 → 1000).
8. **Familles** : les adultes de bon moral forment des couples ; les enfants héritent de l'ADN et
   d'une part des compétences de leurs parents, et deviennent adultes à 16 ans.
9. **Forêts et roche** : les arbres repoussent seuls (plantez aussi des pousses !), les champs de
   roche cachent des filons de minerai au cœur.
10. **Voies de circulation** : tracez des chemins, routes ou rails entre le camp et vos zones de
    récolte — on s'y déplace jusqu'à 3× plus vite et **presque sans fatigue**.
11. **Transport** : forgez un sac à dos (25 u.), un chariot (70 u.) ou un camion (160 u.) pour
    augmenter la charge par voyage. Avec deux **gares** reliées par des rails et une **locomotive**,
    un train fait la navette tout seul.

---

## 🚀 Publier sur GitHub

Depuis le dossier du projet :

```bash
git init
git add .
git commit -m "Terres Brisées — simulateur de colonie"

# créez un dépôt vide sur https://github.com/new (sans README), puis :
git remote add origin https://github.com/VOTRE-PSEUDO/terres-brisees.git
git branch -M main
git push -u origin main
```

- La première fois, GitHub demande une authentification : utilisez un
  **Personal Access Token** (Settings → Developer settings → Tokens) comme mot de passe,
  ou configurez une clé SSH.
- Sous Windows, **GitHub Desktop** fait tout ceci sans ligne de commande.
- Le dossier `node_modules` et `dist` sont déjà exclus (`.gitignore`) : seul le code source est publié.

### 🔄 Mettre à jour le dépôt après une modification

Le dépôt existe déjà et le `remote` est configuré ? Trois commandes suffisent :

```bash
git add .
git commit -m "Nouveautés : transport, chemins/routes/rails, trains, rythme ×5"
git push
```

Sous GitHub Desktop : bouton **Commit** puis **Push origin**.

### 🌍 Option : jouer en ligne via GitHub Pages

```bash
npm install -D gh-pages
npx vite build --base=./
npx gh-pages -d dist
```

Activez Pages dans *Settings → Pages → branche `gh-pages`* : le jeu sera public à
`https://VOTRE-PSEUDO.github.io/terres-brisees/`.

---

## 📁 Structure du projet

```
src/
├── game/
│   ├── types.ts     données : 34 bâtiments, 5 roches, 5 minerais, traits, animaux, techs
│   ├── world.ts     génération de la carte 512×512, régions, pathfinding BFS
│   ├── engine.ts    simulation : besoins, IA, familles, chasse, brouillard, territoire
│   ├── render.ts    rendu canvas : sprites, brouillard, traces, jour/nuit, minimap
│   └── audio.ts     effets sonores synthétisés (WebAudio)
├── App.tsx          interface : HUD, onglets, inspecteur, overlays
├── index.css        thème (palette terre/ambre/mousse, polices)
└── main.tsx         point d'entrée
```

---

## ⚖️ Licence

Projet personnel libre d'utilisation et de modification.
