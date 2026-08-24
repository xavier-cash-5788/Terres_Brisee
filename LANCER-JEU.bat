@echo off
chcp 65001 > nul
title Terres Brisées
cd /d "%~dp0"

echo.
echo  ======================================================
echo     TERRES BRISEES - Installation et lancement auto
echo  ======================================================
echo.

REM --- Vérification de Node.js ---
node -v >nul 2>&1
if errorlevel 1 (
    echo  [ERREUR] Node.js n'est pas installé sur cet ordinateur.
    echo.
    echo  Téléchargez-le ici :  https://nodejs.org   (version LTS)
    echo  Installez-le en suivant l'assistant, puis relancez ce fichier.
    echo.
    pause
    exit /b 1
)

for /f "delims=" %%v in ('node -v') do set NODEVER=%%v
echo  Node.js détecté : %NODEVER%

REM --- Installation des dépendances (première fois seulement) ---
if not exist "node_modules" (
    echo.
    echo  [1/2] Première utilisation : installation des dépendances...
    echo        (cela peut prendre 1 à 3 minutes, un café ?)
    echo.
    call npm install
    if errorlevel 1 (
        echo.
        echo  [ERREUR] L'installation a échoué.
        echo  Vérifiez votre connexion internet puis relancez ce fichier.
        pause
        exit /b 1
    )
    echo.
    echo  Dépendances installées.
) else (
    echo.
    echo  [1/2] Dépendances déjà installées : on saute cette étape.
)

REM --- Lancement ---
echo.
echo  [2/2] Lancement du jeu...
echo.
echo  Le navigateur s'ouvrira tout seul dans quelques secondes.
echo  Si rien ne s'ouvre, allez sur :  http://localhost:3000
echo.
echo  -------------------------------------------------------
echo   POUR ARRETER LE JEU : fermez cette fenêtre noire.
echo  -------------------------------------------------------
echo.

start "" cmd /c "timeout /t 6 /nobreak >nul && start http://localhost:3000"
call npm run dev

echo.
echo  Le serveur s'est arrêté. Au revoir, gouverneur !
pause
