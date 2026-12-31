# Space Adventure · Patrick Eders 3D-Portfolio

Interaktives Three.js-Portfolio mit dem begehbaren Spiel **Space Adventure 3D**, sechs Flugrätseln, einem Tagesflug und fünf Physikexperimenten.

## 🚀 Live Demo
- **Website**: [https://patrickwwewe.github.io/mywebsite/](https://patrickwwewe.github.io/mywebsite/)
- **Space Adventure 3D spielen** · [https://patrickwwewe.github.io/mywebsite/pages/play/01_index.html](https://patrickwwewe.github.io/mywebsite/pages/play/01_index.html)
- [Physiklabor und Flugrätsel](https://patrickwwewe.github.io/mywebsite/pages/play/labor.html)

Alle drei Seiten laufen direkt im Browser über GitHub Pages. Für das 3D-Spiel brauchst du JavaScript und WebGL. Angaben zu den verwendeten Modellen und Bibliotheken findest du unter [Credits und Lizenzen](pages/credits.html).

## 📁 Projektstruktur

```
mywebsite/
├── index.html              # 🏠 Haupt-Website mit 3D Portal
├── main.js                 # 🎯 Portal-Orchestrator (verbindet alle Module)
├── main_backup.js          # 💾 Backup der ursprünglichen main.js
├── styles.css              # 🎨 Website-Styling
│
├── js/                     # 🎮 Portfolio-Website Module
│   ├── config.js           # ⚙️ Website-Konfiguration
│   └── modules/
│       ├── scene.js        # 🎬 3D-Szenen-Setup (Renderer, Kamera, Beleuchtung)
│       ├── portal.js       # 🌀 Portal-System (Shader, Geometrie, Animationen)
│       ├── decorations.js  # ✨ Dekorationen (Torus-Ringe, Säulen, Partikel)
│       ├── interactions.js # 🖱️ Portal-Interaktionen (Klicks, Navigation)
│       ├── loading.js      # ⏳ Loading-System (Fortschritts-Anzeige)
│       ├── camera.js       # 📷 Kamera-System (Bewegungen, Übergänge)
│       ├── particles.js    # ⭐ Partikel-Effekte
│       ├── tunnel.js       # 🕳️ Tunnel-Effekte
│       ├── shake.js        # 📳 Kamera-Shake Effekte
│       ├── aberration.js   # 🌈 Farbverzerrung-Effekte
│       └── audio.js        # 🔊 Audio-System
│
├── pages/                  # 📄 Website-Seiten
│   ├── about.html          # ℹ️ Über mich
│   ├── contact.html        # 📧 Kontakt
│   ├── credits.html        # 🎭 Credits
│   ├── impressum.html      # ⚖️ Impressum
│   ├── projekte.html       # 🛠️ Projekte
│   └── play/               # 🎮 SPACE ADVENTURE SPIEL
│       ├── 01_index.html   # 🚀 Spiel-HTML
│       ├── 01_index.css    # 🎨 Spiel-Styling
│       ├── labor.html      # Physiklabor, Flugrätsel und Tagesflug
│       ├── labor.css       # Gestaltung der Laborseite
│       ├── vendor/         # Three.js und GLTFLoader
│       ├── art/            # Sternennebel, Akkretionsscheibe und Schriftzug
│       └── modules/        # Spiel, Grafik, Experimente und Audio
├── tests/                  # Automatische Tests für Flug und Landung

└── blender/                # 🎨 3D-Assets
    └── need_some_space/
        ├── need_some_space.glb     # 🌌 Sternenfeld der Galaxie
        └── credits schwarzes loch mit sterne.txt
```

## 🏠 Portfolio-Website Module

### 🎬 **scene.js** - 3D-Szenen-Grundlagen
- **Zweck**: Erstellt die grundlegende 3D-Szene für das Portfolio-Portal
- **Funktionen**:
  - `initializeScene()` - Renderer, Kamera, Szene
  - `setupLighting()` - Ambient- und Point-Lights
  - `setupPostProcessing()` - Bloom-Effekte für magisches Portal
  - `setupResizeHandler()` - Responsive Anpassung

### 🌀 **portal.js** - Magisches Portal-System  
- **Zweck**: Das zentrale 3D-Portal mit GLSL-Shadern
- **Funktionen**:
  - `createPortalMaterial()` - Shader mit animierten Ringen
  - `createPortalGeometry()` - Portal-Mesh erstellen
  - `updatePortalAnimation()` - Zeit-Updates für Animationen
  - `changePortalColors()` - Dynamische Farbwechsel-Animationen

### ✨ **decorations.js** - Portal-Dekoration
- **Zweck**: Alle dekorativen 3D-Objekte um das Portal
- **Funktionen**:
  - `createTorusRings()` - Rotierende Ringe um Portal
  - `createBackgroundColumns()` - Säulen im Hintergrund
  - `createParticleSystem()` - Schwebende Partikel-Effekte
  - `updateDecorations()` - Animationen aktualisieren

### 🖱️ **interactions.js** - Portal-Interaktion
- **Zweck**: Portal-Klicks und Navigation zu Unterseiten
- **Funktionen**:
  - `initializePortalInteraction()` - Klick-Events setup
  - `activatePortal()` - Portal-Aktivierung mit Effekten
  - `initializeMenuEvents()` - Navigation zu About, Projekte, etc.
  - Portal-Status: `isPortalActivated()`, `isPortalAnimating()`

## Space Adventure 3D

Öffne **Play** im Portal oder rufe [das Spiel](pages/play/01_index.html) direkt auf. Auf der Station E-01 wählst du zwischen dem **freien Gefecht (E)** und dem **Torrennen (T)**. Das Rennen führt in drei Etappen durch je vier Tore zurück zur Station. Der Browser speichert deine Bestzeit und deinen Punkterekord für das Gefecht getrennt.

### Freies Gefecht

Jage Drohnen oder zerlege Asteroiden. Fliege zu den goldenen Kristallen, um sie einzusammeln. In der Werkstatt kannst du damit die Waffen, den Schild oder den Magnetkern für den aktuellen Flug verbessern. Türkise Versorgungskisten reparieren die Hülle und aktivieren zwölf Sekunden Schnellfeuer.

Ein violetter Plasmakomet kreuzt nach sechs Sekunden deinen Flugweg und kehrt später wieder. Drücke **X** oder tippe auf **Komet**, um ihn zu verfolgen. Zerstöre den Kern mit dem Laser für 500 Punkte und zwei Begleitdrohnen. Sie fangen 18 Sekunden lang Plasmageschosse ab und greifen feindliche Schiffe an. Du kannst den Kometen auch vorbeifliegen lassen.

Jeder weitere Abschuss innerhalb von fünf Sekunden erhöht den Punktemultiplikator bis auf das Fünffache. Nach sieben Abschüssen erscheint das Kommandoschiff Regent. Fliege näher als 80 Meter heran oder zünde deinen EMP innerhalb von 100 Metern, um seinen goldenen Schild zu überwinden.

### Steuerung

| Aktion | Steuerung |
| --- | --- |
| Gehen und umsehen | WASD und mit der Maus ziehen |
| Sprinten und springen | Shift und Leertaste |
| Vorwärts, rückwärts und seitwärts fliegen | W/S und A/D |
| Lenken und Loopings fliegen | Pfeiltasten oder mit gedrückter Maustaste ziehen. Im Gefecht rechts halten, sonst links. |
| Komet verfolgen | X oder die violette Schaltfläche |
| Steigen, sinken und beschleunigen | E im Gefecht oder Leertaste im Rennen, C zum Sinken und Shift für Boost |
| Ausweichrolle im Gefecht | Shift mit A oder D, mobil beim seitlichen Flug Boost drücken. Nach 2,6 Sekunden ist die nächste Rolle möglich. |
| Laser abfeuern | Linksklick auf ein Ziel oder Leertaste für Dauerfeuer nach vorn |
| EMP auslösen und Werkstatt öffnen | Q für EMP und U für die Werkstatt |
| Zielhilfe umschalten | F folgt einer Drohne oder im Rennen dem nächsten Tor. W gibt Schub. |
| Cockpit oder Außenansicht | V |
| Etappe im Rennen neu starten | R |
| Galaxie vom Startdeck aus betrachten | G, mit dem Mausrad oder + und − zoomen |
| Spielmenü | Esc |

Beim Lenken mit der Maus kannst du beliebig viele volle Drehungen ausführen. Lass die Taste los, um den Mauszeiger freizugeben. Ohne Mausfang und auf Touchscreens drehst du dich weiter, solange du beim Ziehen den linken oder rechten Bildschirmrand berührst.

Auf dem Touchscreen bewegst du dich mit dem linken Steuerknüppel und ziehst rechts zum Umsehen. Im Gefecht ist die Zielhilfe auf Touchgeräten anfangs aktiv. Halte die Feuertaste gedrückt und weiche mit dem Stick aus.

## Optionales Physiklabor und Flugrätsel

Über das Atomsymbol oder [labor.html](pages/play/labor.html) erreichst du das Labor unabhängig vom 3D-Spiel. Die sechs Flugrätsel und der **Tagesflug** haben eine eigene Steuerung. Der Tagesflug richtet sich nach dem lokalen Kalenderdatum. Der Browser speichert die Bestzeiten der Rätsel und des Tagesflugs lokal.

### Flugbahn planen

Ziehe mit der Maus oder dem Finger über das Flugfeld, um zu zielen. Stelle Winkel und Schub so ein, dass dein Schiff alle goldenen Signale einsammelt und dann ins türkise Tor fliegt. Eine grüne Vorschau bestätigt einen passenden Kurs. Mit **Abflug** startet der Flug. Die **Flughilfe** erklärt bei Bedarf einen möglichen Kurs.

| Steuerung | Funktion |
| --- | --- |
| ↑ und ↓ | Winkel verändern |
| ← und → | Schub verändern |
| Leertaste | Start oder Pause |
| R | Neuer Versuch |
| Esc | Während des Flugs pausieren, sonst ins Menü zurückkehren |

### Physiklabor

Die fünf Experimente sind unabhängig vom Missionsfortschritt zugänglich. Die Modelle verwenden simulierte Daten.

- **Schwarze Löcher** zeigen eine Annäherung mit modellierter Gravitationswelle und Nachschwingen.
- **Galaxienkollision** berechnet die Anziehung beider Kerne auf Tausende von Sternen.
- **Mondlandung** erfordert zwei Füße auf dem Pad, höchstens 2,5 m/s vertikal und 2 m/s horizontal. Mit ← und → steuern und mit ↑ abbremsen. Auf Touchscreens stehen drei Tasten bereit.
- **Teilchenkollision** zeigt die Bahnen geladener Teilchen bei veränderlichem Magnetfeld.
- **Doppelpendel** vergleicht 40 leicht versetzte Anfangswinkel.

## 🎯 Hauptfunktionen

### 🏠 Portfolio-Website
#### Portal-Interaktion
1. **Klick auf Portal** → `activatePortal()`
2. **Flug-Animation** durch Portal (`enterPortal()`)
3. **Farbwechsel** Magenta→Gold zu Cyan→Purple
4. **Navigation** zu verschiedenen Seiten (About, Projekte, Contact)

#### Animationen
- **Portal**: Rotierende Ringe, Farbverläufe, Glow-Effekte
- **Dekorationen**: Rotierende Torus-Ringe, schwebende Partikel
- **Kamera**: Subtile Parallax-Bewegung für Lebendigkeit
- **Loading**: Realistische Fortschritts-Simulation

### Spieltechnik

Three.js rendert die Station, das Schiff und den Flugkurs mit WebGL. Der GLTFLoader lädt das Sternenfeld von Loïc Norgeot aus `blender/need_some_space/`. Ein eigener Shader berechnet das Schwarze Loch und die leuchtende Akkretionsscheibe aus der jeweiligen Kameraperspektive. Die Bibliotheken und das Modell liegen im Repository.

Bei den Flugrätseln verwenden Vorschau und Flug dasselbe vereinfachte Newton-Modell mit Zeitschritten von 1/120 Sekunde. Für den Hintergrund der Laborseite steht neben WebGL 2 auch Canvas 2D zur Verfügung.

### 🌐 Cross-Platform Design
- Automatische Anpassung an Fenstergröße
- Optimiert für Desktop und Mobile
- High-DPI Display Support
- PWA-Ready (Progressive Web App)

## 🚀 Entwicklung

### Server starten
```bash
# Python HTTP Server (für lokale Entwicklung)
cd mywebsite
python -m http.server 8000

# Dann öffne:
# - Portfolio: http://localhost:8000
# - Spiel: http://localhost:8000/pages/play/01_index.html
```

### 🏠 Portfolio-Website bearbeiten
- **Neue Portal-Effekte**: `js/modules/portal.js` Shader anpassen  
- **Interaktionen**: `js/modules/interactions.js` Events hinzufügen
- **Kamera-Presets**: `js/modules/camera.js` neue Positionen definieren
- **Partikel-Systeme**: `js/modules/particles.js` erweitern

### Spiel und Labor entwickeln

- `pages/play/modules/GameEngine.js` steuert Eingaben, Kamera, Spielablauf und Bestzeit.
- `Station.js`, `Starship.js`, `Worlds.js` und `BlackHole.js` bauen die 3D-Welt auf. `Course.js` definiert Etappen, Tore und Asteroidengürtel.
- `Combat.js` verwaltet Gefechte, Beute und Upgrades. `Scope.js`, `Raider.js` und `Blast.js` zeichnen Radar, Gegner und Waffeneffekte. `CometRun.js` steuert die Kometenjagd und die Eskorte. `FlightPointer.js` verarbeitet Maus und Touch.
- `OrbitalGame.js` steuert die Laborseite. `Daily.js` erzeugt den Tagesflug.
- `Orbit.js` definiert die Missionen und berechnet die Flugbahn. `Flight.js` zeichnet das Flugfeld.
- `Cosmos.js` enthält den Shader und die 2D-Alternative. `Sound.js` erzeugt die Klänge mit Web Audio.
- `Lab.js` verbindet die fünf Experimente mit ihren Reglern.
- Mit `node --test tests/*.test.mjs` im Projektordner lassen sich die Flug- und Landemodelle prüfen. Getestet mit Node.js 24.

### Debug-Modi
**Portfolio-Website** - Browser-Konsole:
```
🌀 3D Portal Portal
✨ Interaktives WebGL-Portal
🎯 Klicke ins Portal für Navigation
```

## 🎨 Anpassungen

### 🏠 Portfolio-Website Customization

#### Portal-Farben ändern
```javascript
// In js/modules/portal.js - neue Presets hinzufügen
export const PORTAL_PRESETS = {
  newPreset: { 
    col1: '#ff0000',  // Rot
    col2: '#00ff00',  // Grün  
    label: 'Rot → Grün' 
  }
};
```

#### Kamera-Positionen
```javascript
// In js/modules/camera.js - neue Presets definieren  
export const CAMERA_PRESETS = {
  dramatic: {
    position: new THREE.Vector3(3, 5, 10),
    lookAt: new THREE.Vector3(0, 0, 0)
  }
};
```

## 💡 Performance-Tipps

### 🏠 Portfolio-Website
- **Module laden**: Moderne Browser cachen Module automatisch
- **Shader-Komplexität**: Portal-Shader ist GPU-optimiert
- **Partikel-Count**: In `decorations.js` anpassbar (Standard: 600)
- **Bloom-Qualität**: In `scene.js` konfigurierbar

### Flugrätsel
- Die Auflösung der Hintergrundgrafik sinkt automatisch, wenn das Rendern zu lange dauert.
- Der Browser pausiert den Flug beim Wechsel in einen anderen Tab.

## 🛠️ Troubleshooting

### CORS-Fehler
- **Problem**: `file://` Protocol blockiert Module/GLB-Dateien
- **Lösung**: Lokalen HTTP-Server verwenden (`python -m http.server 8000`)

### Performance-Probleme  
- **Portfolio**: `devicePixelRatio` in `scene.js` reduzieren
- **Space Adventure 3D** · WebGL und Hardwarebeschleunigung im Browser prüfen.

### Module nicht gefunden
- **Problem**: Import-Pfade incorrect
- **Portfolio**: Relative Pfade von `main.js` aus prüfen
- **Space Adventure 3D** · Lokale Pfade in `pages/play/modules/` und `pages/play/vendor/` prüfen

### GitHub Pages Deployment
- **Problem**: Paths funktionieren lokal aber nicht auf GitHub Pages
- **Lösung**: Repository-Name in URLs berücksichtigen (`/mywebsite/...`)
- **Check**: Base-URL in Browser Developer Tools prüfen

## 🚀 Deployment

### GitHub Pages Setup
1. **Repository Settings** → Pages → Source: Deploy from branch
2. **Branch**: `main` / `master` auswählen
3. **Folder**: `/ (root)` auswählen
4. **Custom Domain** (optional): `your-domain.com`

### Build & Deploy Workflow
```bash
# Lokaler Test
cd mywebsite
python -m http.server 8000

# Git Commands
git add .
git commit -m "Update Space Adventure + Portfolio"
git push origin main

# GitHub Pages URL (automatisch):
# https://patrickwwewe.github.io/mywebsite/
```

## Credits

- **3D Engine**: [Three.js](https://threejs.org/) - WebGL 3D Library
- **3D Modeling**: [Blender](https://www.blender.org/) - Open Source 3D Creation Suite
- **Hosting**: [GitHub Pages](https://pages.github.com/) - Free Static Site Hosting
