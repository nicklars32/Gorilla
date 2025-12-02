// --- SPIEL KONFIGURATION ---
const BUILDING_HEIGHT = 20; // Anzahl der Etagen
const COLUMNS = 3; // Anzahl der vertikalen Spalten für Fenster/Bewegung
const TILE_SIZE = 30; // Höhe und Breite einer "Kachel" (für einfache Positionierung)
const WINDOW_ROWS_PER_FLOOR = 2; // Zwei Fensterreihen pro Etage

// SCHADEN & HEILUNG
const BOSS_DAMAGE = 15;
const BANANA_HEAL = 15;
const BOSS_THROW_INTERVAL = 1500; // Boss wirft alle 1.5 Sekunden

// GEGENSTÄNDE: [Anzeige-Emoji, Punkte]
const ITEMS = {
    "Stift": ["🖊️", 1],
    "Locher": ["🕳️", 1],
    "Laptop": ["💻", 5],
    "Vase": ["🏺", 10],
    "Banane": ["🍌", 0], // Spezial: Heilung
};

// --- SPIEL ZUSTAND ---
let ape = {
    col: 1, // Start in der Mitte
    row: 0, // Start unten (Boden)
    energy: 100,
};
let inventory = {};
let gameActive = true;
let bossThrowTimer = null;

// --- DOM ELEMENTE ---
const apeElement = document.getElementById('ape');
const buildingElement = document.getElementById('building');
const energyBar = document.getElementById('energy-bar');
const energyValue = document.getElementById('energy-value');
const itemCount = document.getElementById('item-count');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayMessage = document.getElementById('overlay-message');
const finalInventory = document.getElementById('final-inventory');

// --- HILFSFUNKTIONEN ---

// Generiert das Raster von Fenstern
function setupBuilding() {
    buildingElement.style.height = (BUILDING_HEIGHT * WINDOW_ROWS_PER_FLOOR * TILE_SIZE) + 'px';

    for (let r = 0; r < BUILDING_HEIGHT * WINDOW_ROWS_PER_FLOOR; r++) {
        for (let c = 0; c < COLUMNS; c++) {
            // Alle ungeraden Spalten sind Lücken, nur gerade Spalten haben Fenster (0, 2, 4...)
            if (c % 2 === 0) continue; 
            
            const windowEl = document.createElement('div');
            windowEl.classList.add('window');
            windowEl.style.left = `${(c / 2) * (buildingElement.offsetWidth / (COLUMNS/2)) + 20}px`; // Positioniere die Fenster
            windowEl.style.bottom = `${r * TILE_SIZE + 5}px`;
            windowEl.dataset.row = r;
            windowEl.dataset.col = c;
            windowEl.dataset.smashed = 'false';
            windowEl.style.backgroundColor = `hsl(200, 70%, ${50 + r}%)`; // Farbverlauf
            buildingElement.appendChild(windowEl);
        }
    }
}

// Aktualisiert die Affen-Position im DOM und den Kamera-Scroll
function updateApePosition() {
    // 1. Horizontale Position
    // Berechne die Pixel-Position basierend auf der Spalte (col)
    const buildingWidth = buildingElement.offsetWidth;
    const offset = buildingWidth / (COLUMNS + 1);
    apeElement.style.left = `${ape.col * offset}px`;

    // 2. Vertikale Position
    apeElement.style.bottom = `${ape.row * TILE_SIZE}px`;

    // 3. Kamera-Scroll: Halte den Affen im Blickfeld
    // Scrolle das Spiel nach unten, wenn der Affe hoch klettert (simuliert)
    const apeYCenter = ape.row * TILE_SIZE + (apeElement.offsetHeight / 2);
    const containerHeight = document.getElementById('game-container').offsetHeight;
    
    // Verschiebe das Gebäude, um den Affen zentriert zu halten
    // Die Ape-Element-Position ist relativ zum Building.
    let scrollPosition = containerHeight / 2 - apeYCenter;

    // Begrenze den Scroll, damit das Gebäude nicht ins Nirvana scrollt
    const maxScroll = (BUILDING_HEIGHT * WINDOW_ROWS_PER_FLOOR * TILE_SIZE) - containerHeight;
    scrollPosition = Math.max(-maxScroll, Math.min(0, scrollPosition));
    
    buildingElement.style.transform = `translateY(${scrollPosition}px)`;
}

// Aktualisiert die Statusanzeige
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

// --- SPIEL LOGIK ---

// Bewegt den Affen und prüft auf Sieg
function moveApe(direction) {
    if (!gameActive) return;

    if (direction === 'up') ape.row = Math.min(ape.row + 1, BUILDING_HEIGHT * WINDOW_ROWS_PER_FLOOR);
    else if (direction === 'down') ape.row = Math.max(ape.row - 1, 0);
    else if (direction === 'left') ape.col = Math.max(ape.col - 2, 1); // Bewegt sich nur auf ungerade Spalten (Fensterreihen)
    else if (direction === 'right') ape.col = Math.min(ape.col + 2, COLUMNS);

    updateApePosition();
    checkGameEnd();
}

// Schlägt das Fenster an der aktuellen Position ein
function smashWindow() {
    if (!gameActive) return;

    // Finde das Fenster, das der Affe gerade "berührt"
    const windowEl = document.querySelector(`.window[data-row="${ape.row}"][data-col="${ape.col}"]`);

    if (windowEl && windowEl.dataset.smashed === 'false') {
        windowEl.classList.add('smashed');
        windowEl.dataset.smashed = 'true';

        // Zufälligen Gegenstand bestimmen
        const itemKeys = Object.keys(ITEMS);
        const randomItemKey = itemKeys[Math.floor(Math.random() * itemKeys.length)];
        const [emoji, points] = ITEMS[randomItemKey];

        // Gegenstand ins Inventar
        inventory[randomItemKey] = (inventory[randomItemKey] || 0) + 1;
        
        // Spezial-Effekte
        if (randomItemKey === "Banane") {
            ape.energy = Math.min(100, ape.energy + BANANA_HEAL);
        }

        // Visuelles Feedback
        windowEl.textContent = emoji;
        windowEl.style.fontSize = '20px';
        windowEl.style.textAlign = 'center';

        updateStatus();
    }
}

// Boss wirft einen Gegenstand (simuliert Schaden)
function bossThrow() {
    if (!gameActive) return;

    // Nur werfen, wenn der Affe schon etwas geklettert ist (z.B. Etage 5)
    if (ape.row < WINDOW_ROWS_PER_FLOOR * 5) return;

    // 1. Schaden zufügen
    takeDamage(BOSS_DAMAGE);
    
    // 2. Visuelle Simulation eines fallenden Gegenstands
    const fallingItem = document.createElement('div');
    fallingItem.classList.add('falling-item');
    fallingItem.textContent = "🧱"; // Ziegelstein als Wurfgeschoss
    
    // Setze die Startposition auf den Boss
    const bossEl = document.getElementById('boss');
    const bossX = bossEl.offsetLeft;
    
    fallingItem.style.left = `${bossX}px`;
    fallingItem.style.top = `${bossEl.offsetTop}px`;
    
    buildingElement.appendChild(fallingItem);

    // Entferne das Element nach der Animation
    setTimeout(() => {
        fallingItem.remove();
    }, 1500);

    checkGameEnd();
}

// Reduziert die Energie des Affen
function takeDamage(damage) {
    if (!gameActive) return;
    ape.energy -= damage;
    updateStatus();
    
    // Visuelles Feedback für Treffer
    apeElement.style.transition = 'none';
    apeElement.style.filter = 'brightness(200%)';
    setTimeout(() => {
        apeElement.style.filter = 'none';
        apeElement.style.transition = 'left 0.1s, bottom 0.1s';
    }, 100);
}

// Prüft, ob das Spiel beendet ist
function checkGameEnd() {
    // 1. Prüfe auf Niederlage
    if (ape.energy <= 0) {
        endGame(false);
        return;
    }

    // 2. Prüfe auf Sieg
    if (ape.row >= BUILDING_HEIGHT * WINDOW_ROWS_PER_FLOOR) {
        endGame(true);
    }
}

// Zeigt den End-Screen an
function endGame(win) {
    gameActive = false;
    clearInterval(bossThrowTimer);
    
    if (win) {
        overlayTitle.textContent = "🎉 SIEG!";
        overlayMessage.textContent = "Du hast die Spitze des Hochhauses erreicht und dem kleinen Mann die Show gestohlen!";
        document.getElementById('boss').textContent = "😭"; // Boss weint
    } else {
        overlayTitle.textContent = "❌ GAME OVER";
        overlayMessage.textContent = "Deine Energie ist auf 0 gesunken. Das Gebäude war zu hoch!";
        apeElement.textContent = "💀";
    }

    // Inventar im End-Screen anzeigen
    finalInventory.innerHTML = '<h3>Gesammelte Gegenstände:</h3>';
    let totalScore = 0;
    let totalItems = 0;

    for (const [item, count] of Object.entries(inventory)) {
        const [emoji, points] = ITEMS[item];
        const itemScore = points * count;
        totalScore += itemScore;
        totalItems += count;

        finalInventory.innerHTML += `<p>${emoji} ${item} x${count} (Punkte: ${itemScore})</p>`;
    }
    finalInventory.innerHTML += `<h4>Gesamte Gegenstände: ${totalItems}</h4>`;
    finalInventory.innerHTML += `<h2>GESAMTPUNKTE: ${totalScore}</h2>`;

    overlay.style.display = 'flex';
}

// Setzt das Spiel zurück
function resetGame() {
    // Zustand zurücksetzen
    ape = { col: 1, row: 0, energy: 100 };
    inventory = {};
    gameActive = true;
    
    // DOM zurücksetzen
    apeElement.textContent = '🐒';
    document.getElementById('boss').textContent = '👺';
    overlay.style.display = 'none';
    buildingElement.innerHTML = '<div id="boss">👺</div><div id="ape">🐒</div>'; // Gebäude leeren und neu befüllen
    
    // Initialisieren und starten
    setupBuilding();
    updateApePosition();
    updateStatus();
    
    // Timer neu starten
    bossThrowTimer = setInterval(bossThrow, BOSS_THROW_INTERVAL);

    // Event Listener neu zuweisen, falls sie durch die Neudefinition des DOM verloren gehen
    document.getElementById('ape').style.transition = 'left 0.1s, bottom 0.1s'; // Transition wiederherstellen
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
    
    // Steuerung über Tastatur (optional)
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
