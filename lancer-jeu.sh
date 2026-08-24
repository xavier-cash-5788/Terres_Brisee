#!/usr/bin/env bash
# ======================================================
#  TERRES BRISEES — installation et lancement automatiques
#  Usage :  ./lancer-jeu.sh   (ou double-clic sous GNOME/KDE)
# ======================================================

cd "$(dirname "$0")" || exit 1

echo
echo "  ======================================================"
echo "     TERRES BRISEES — installation et lancement auto"
echo "  ======================================================"
echo

# --- Vérification de Node.js ---
if ! command -v node >/dev/null 2>&1; then
    echo "  [ERREUR] Node.js n'est pas installé."
    echo
    echo "  Installez-le avec :"
    echo "     sudo apt update && sudo apt install nodejs npm"
    echo "  (ou https://nodejs.org pour une version récente)"
    echo
    read -rp "  Appuyez sur Entrée pour fermer..."
    exit 1
fi

echo "  Node.js détecté : $(node -v)"

# --- Installation des dépendances (première fois seulement) ---
if [ ! -d "node_modules" ]; then
    echo
    echo "  [1/2] Première utilisation : installation des dépendances..."
    npm install
    if [ $? -ne 0 ]; then
        echo
        echo "  [ERREUR] npm install a échoué."
        echo "  En cas d'erreur de permissions : sudo chown -R \$USER ~/.npm"
        read -rp "  Appuyez sur Entrée pour fermer..."
        exit 1
    fi
    echo
    echo "  Dépendances installées."
else
    echo
    echo "  [1/2] Dépendances déjà installées : on saute cette étape."
fi

# --- Lancement ---
echo
echo "  [2/2] Lancement du jeu..."
echo "  Le navigateur s'ouvrira tout seul dans quelques secondes."
echo "  Si rien ne s'ouvre, allez sur :  http://localhost:3000"
echo
echo "  -------------------------------------------------------"
echo "   POUR ARRÊTER LE JEU : Ctrl + C dans ce terminal."
echo "  -------------------------------------------------------"
echo

(sleep 6 && (xdg-open http://localhost:3000 >/dev/null 2>&1 || true)) &

npm run dev
