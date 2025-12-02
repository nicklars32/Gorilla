// --- SPIEL KONFIGURATION ---
const BUILDING_FLOORS = 15; // Reduziert für einfacheres Testen
const COLUMNS = 3; // Horizontaler Raster: 1 (Links), 2 (Mitte), 3 (Rechts)
const TILE_SIZE = 40; // Pixelhöhe pro "Schritt"
const WINDOW_ROWS_PER_FLOOR = 1; // Ein Fenster pro Etage

// ... (REST der KONSTANTEN wie BOSS_DAMAGE, ITEMS bleiben gleich) ...
const BOSS_DAMAGE = 15;
const BANANA_HEAL = 15;
const BOSS_THROW_INTERVAL = 1500; 

const ITEMS = {
    "Stift": ["🖊️", 1],
    "Laptop": ["💻", 5],
    "Vase": ["🏺", 10],
    "Banane": ["🍌", 0],
};


// --- SPIEL ZUSTAND ---
let ape = {
    col: 2, // Start in der Mitte (2. Spalte ist Mitte im 3-Spalten-Modell)
    row: 0, 
    energy: 100,
};
let inventory = {};
let gameActive = true;
let bossThrowTimer = null;

// --- DOM ELEMENTE (MÜSSEN ZUERST DEFINIERT WERDEN) ---
const gameContainer = document.getElementById('game-container');
const apeElement = document.getElementById('ape');
const bossElement = document.getElementById('boss'); // NEU: Direktes Referenzieren
const buildingElement = document.getElementById('building');
const energyBar = document.getElementById('energy-bar');
const energyValue = document.getElementById('energy-value');
const itemCount = document.getElementById('item-count');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayMessage = document.getElementById('overlay-message');
const finalInventory = document.getElementById('final-inventory');
const totalRows = BUILDING_FLOORS * WINDOW_ROWS_PER_FLOOR; // Maximale Höhe

// --- HILFSFUNKTIONEN ---

function setupBuilding() {
    // Alte Fenster entfernen
    buildingElement.querySelectorAll('.window').forEach(el => el.remove());

    // Setze die tatsächliche Höhe des Gebäudes im CSS
    buildingElement.style.height = (totalRows * TILE_SIZE) + 'px';

    for (let r = 0; r < totalRows; r++) {
        // Die Spalten 1 und 3 sind die Fensterreihen
        for (let c = 1; c <= COLUMNS; c += 2) { 
            const windowEl = document.createElement('div');
            windowEl.classList.add('window');
            
            // Berechne die horizontale Position 
            const horizontalOffset = buildingElement.offsetWidth / (COLUMNS + 1);
            windowEl.style.left = `${horizontalOffset * c - 15}px`; // -15px zentriert das 30px breite Fenster
            windowEl.style.bottom = `${r * TILE_SIZE + 5}px`;

            windowEl.dataset.row = r;
            windowEl.dataset.col = c;
            windowEl.dataset.smashed = 'false';
            buildingElement.appendChild(windowEl);
        }
    }
}

function updateApePosition() {
    // 1. Horizontale Position
    // Berechne die Pixel-Position basierend auf der Spalte (col)
    const buildingWidth = buildingElement.offsetWidth;
    // Der Offset muss jetzt auf 4 Segmente basieren (0, 1, 2, 3), damit 1 und 3 in der Mitte der Fenster sind
    const offset = buildingWidth / (COLUMNS + 1); 
    apeElement.style.left = `${ape.col * offset - (apeElement.offsetWidth / 2)}px`;

    // 2. Vertikale Position
    apeElement.style.bottom = `${ape.row * TILE_SIZE}px`;

    // 3. Kamera-Scroll (Zentrieren des Affen)
    const containerHeight = gameContainer.offsetHeight;
    
    // Die y-Position des Affen relativ zum Gebäude-Boden
    const apeYRelativeToBottom = ape.row * TILE_SIZE; 
    
    // Wie weit muss das GEBÄUDE nach unten (positiver Wert) verschoben werden, um den Affen zu zentrieren?
    // Der gewünschte Ankerpunkt ist 1/3 von unten im Container
    const desiredApeYPosition = containerHeight * 0.3; 
    
    // Die Verschiebung des Gebäudes (CSS transform: translateY)
    let scrollPosition = desiredApeYPosition - apeYRelativeToBottom;

    // Begrenze den Scroll: Das Gebäude darf oben nicht ins Leere scrollen
    const maxScrollUp = (totalRows * TILE_SIZE) - containerHeight;
    scrollPosition = Math.max(-maxScrollUp, Math.min(0, scrollPosition));
    
    buildingElement.style.transform = `translateY(${scrollPosition}px)`;
    
    // Positioniere den Boss auf dem Dach
    bossElement.style.left = `${buildingWidth / 2 - 15}px`;
}

// ... (ALLE ANDEREN SPIEL-FUNKTIONEN WIE moveApe, smashWindow, bossThrow, takeDamage, checkGameEnd, endGame bleiben gleich) ...

function updateStatus() {
    energyValue.textContent = Math.max(0, ape.energy);
    energyBar.style.width = `${Math.max(0, ape.energy)}%`;
    energyBar.style.backgroundColor = ape.energy > 50 ? 'green' : ape.energy > 20 ? 'orange' : 'red';
    
    let totalItems = 0;
    for (const key in inventory) {
        totalItems += inventory[key];
    }
    itemCount.textContent = totalItems;
}

function moveApe(direction) {
    if (!gameActive) return;

    if (direction === 'up') ape.row = Math.min(ape.row + 1, totalRows);
    else if (direction === 'down') ape.row = Math.max(ape.row - 1, 0);
    // Affe bewegt sich nur auf die Fensterreihen (ungerade Spalten 1 und 3)
    else if (direction === 'left') ape.col = Math.max(ape.col - 2, 1); 
    else if (direction === 'right') ape.col = Math.min(ape.col + 2, COLUMNS);

    updateApePosition();
    checkGameEnd();
}

function smashWindow() {
    if (!gameActive) return;
    
    // Suche in den Spalten 1 und 3 (Fenster)
    if (ape.col % 2 !== 0) {
        const windowEl = document.querySelector(`.window[data-row="${ape.row}"][data-col="${ape.col}"]`);
        
        if (windowEl && windowEl.dataset.smashed === 'false') {
            windowEl.classList.add('smashed');
            windowEl.dataset.smashed = 'true';

            const itemKeys = Object.keys(ITEMS);
            const randomItemKey = itemKeys[Math.floor(Math.random() * itemKeys.length)];
            const [emoji, points] = ITEMS[randomItemKey];

            inventory[randomItemKey] = (inventory[randomItemKey] || 0) + 1;
            
            if (randomItemKey === "Banane") {
                ape.energy = Math.min(100, ape.energy + BANANA_HEAL);
            }

            windowEl.textContent = emoji;
            windowEl.style.fontSize = '20px';
            updateStatus();
        }
    }
}

function bossThrow() {
    if (!gameActive) return;

    // Nur werfen, wenn der Affe mindestens bei 1/3 der Höhe ist
    if (ape.row < totalRows / 3) return;

    takeDamage(BOSS_DAMAGE);
    
    // Visuelle Simulation des Wurfs (unverändert)
    // ...
}

function takeDamage(damage) {
    if (!gameActive) return;
    ape.energy -= damage;
    updateStatus();
    
    // Visuelles Feedback (unverändert)
    // ...
}

function checkGameEnd() {
    if (ape.energy <= 0) {
        endGame(false);
        return;
    }
    if (ape.row >= totalRows) {
        endGame(true);
    }
}

function endGame(win) {
    gameActive = false;
    clearInterval(bossThrowTimer);
    
    if (win) {
        overlayTitle.textContent = "🎉 SIEG!";
        // ... (Boss-Emoji ändern)
    } else {
        overlayTitle.textContent = "❌ GAME OVER";
        // ... (Affen-Emoji ändern)
    }

    // Inventar im End-Screen anzeigen (unverändert)
    // ...
    overlay.style.display = 'flex';
}

function resetGame() {
    // Zustand zurücksetzen
    ape = { col: 2, row: 0, energy: 100 }; // Startspalte auf 2 gesetzt
    inventory = {};
    gameActive = true;
    
    // DOM zurücksetzen
    apeElement.textContent = '🐒';
    bossElement.textContent = '👺';
    overlay.style.display = 'none';
    
    setupBuilding(); // Gebäude neu aufbauen
    updateApePosition();
    updateStatus();
    
    // Boss-Timer neu starten
    clearInterval(bossThrowTimer);
    bossThrowTimer = setInterval(bossThrow, BOSS_THROW_INTERVAL);
}


// --- EVENT LISTENER ---

document.addEventListener('DOMContentLoaded', () => {
    // Steuerung über Buttons
    document.getElementById('up-btn').addEventListener('click', () => moveApe('up'));
    document.getElementById('down-btn').addEventListener('click', () => moveApe('down'));
    document.getElementById('left-btn').addEventListener('click', () => moveApe('left'));
    document.getElementById('right-btn').addEventListener('click', () => moveApe('right'));
    document.getElementById('smash-btn').addEventListener('click', smashWindow);
    document.getElementById('reset-btn').addEventListener('click', resetGame);
    
    // Tastatur-Steuerung (für Desktop-Test)
    document.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp' || e.key === 'w') moveApe('up');
        else if (e.key === 'ArrowDown' || e.key === 's') moveApe('down');
        else if (e.key === 'ArrowLeft' || e.key === 'a') moveApe('left');
        else if (e.key === 'ArrowRight' || e.key === 'd') moveApe('right');
        else if (e.key === ' ' || e.key === 'Enter') smashWindow();
    });

    // Erstmalig starten
    resetGame();
});
