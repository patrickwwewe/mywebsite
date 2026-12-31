# Space Adventure · Patrick Eders 3D-Portfolio

Interaktives Three.js-Portal mit dem eigenständigen Browser-Spiel **Event Horizon** und fünf Physikexperimenten.

## 🚀 Live Demo
- **Website**: [https://patrickwwewe.github.io/mywebsite/](https://patrickwwewe.github.io/mywebsite/)
- **Event Horizon spielen**: [https://patrickwwewe.github.io/mywebsite/pages/play/01_index.html](https://patrickwwewe.github.io/mywebsite/pages/play/01_index.html)

## 📁 Projektstruktur

```
meine website/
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
│       ├── art/            # Sternennebel, Akkretionsscheibe und Schriftzug
│       └── modules/        # Spiel, Grafik, Experimente und Audio
├── tests/                  # Automatische Tests für Flug und Landung

└── blender/                # 🎨 3D-Assets
    └── need_some_space/
        ├── need_some_space.glb     # 🌌 Schwarzes Loch 3D-Modell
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

## Event Horizon

Öffne **Play** im Portal oder starte über die Projektkarte **Event Horizon**. Das Spiel funktioniert ohne Konto und speichert die Bestzeiten der sechs Missionen lokal im Browser. Der Ton lässt sich über das Lautsprechersymbol einschalten.

### Fliegen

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

Die Bahn folgt einem vereinfachten Newton-Modell mit festen Schritten von 1/120 Sekunde. Vorschau und Flug nutzen dieselben Berechnungen. Der WebGL-2-Shader modelliert Lichtablenkung, glühende Materie und einen beleuchteten Planeten. Die Darstellung ist künstlerisch vereinfacht. Ohne WebGL 2 übernimmt Canvas 2D. Die Spielseite lädt ihre Grafik und Module lokal. Das ältere Blender-Modell samt Lizenz bleibt im Ordner `blender/` archiviert.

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

### Event Horizon entwickeln

- `pages/play/modules/GameEngine.js` verbindet Bedienung, Spielfortschritt und Szenen.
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

### Event Horizon
- Die Auflösung der Hintergrundgrafik sinkt automatisch, wenn das Rendern zu lange dauert.
- Der Browser pausiert den Flug beim Wechsel in einen anderen Tab.

## 🛠️ Troubleshooting

### CORS-Fehler
- **Problem**: `file://` Protocol blockiert Module/GLB-Dateien
- **Lösung**: Lokalen HTTP-Server verwenden (`python -m http.server 8000`)

### Performance-Probleme  
- **Portfolio**: `devicePixelRatio` in `scene.js` reduzieren
- **Event Horizon** · WebGL 2 und Hardwarebeschleunigung im Browser prüfen.

### Module nicht gefunden
- **Problem**: Import-Pfade incorrect
- **Portfolio**: Relative Pfade von `main.js` aus prüfen
- **Event Horizon** · Lokale Pfade in `pages/play/modules/` prüfen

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
