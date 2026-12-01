# Role & Objective
Act as a Senior Mobile Game Developer and Web Game Architect. Design and build a colorful, tactile, candy-themed **Progressive Web App (PWA) mobile game** specifically optimized for **iOS Safari (iPhone & iPad full-screen portrait mode)**—requiring **zero Xcode, zero Apple Developer certificates, and zero paid subscriptions**. 
**100% of the user-facing UI, menus, popups, banners, and game texts must be in natural Romanian.** The game features a level-based Solo Campaign driven by an external `ghicitori.json` file, persistent cross-mode player progression, and a dual-mode Multiplayer system (Asynchronous Score Challenges + Real-Time 1v1 Rooms with interactive traps).

# Tech Stack & Zero-Cost Deployment Requirements
- **Platform & Installation:** Mobile-first Progressive Web App (PWA) with `manifest.json` and Service Worker (`sw.js`) configured for **iOS "Add to Home Screen"** (`apple-mobile-web-app-capable="yes"`, `black-translucent` status bar, custom app icon, offline caching, and `touch-action: none` to prevent Safari rubber-band scrolling/zooming during gameplay).
- **Recommended Frontend Stack:** React + TypeScript + HTML5 Canvas (or lightweight 2D game engine / Framer Motion + CSS Grid) running at a locked 60fps on mobile Safari.
- **Language Requirement:** Every single UI label, button, tutorial hint, combo popup, error message, and status text visible to the user **MUST be in natural Romanian** (e.g., *Campanie*, *Multiplayer*, *Joc Nou*, *Scor*, *Mutări rămase*, *Explozie de Culoare! x2*, *Capcană Trimisă!*, *Victorie!*, *Încearcă din nou*). Keep source code identifiers in clean English.
- **Persistence & Multiplayer Backend (100% Free Tier):**
  - Local persistence via `localStorage` / `IndexedDB` (for instant offline Solo play and mid-game auto-save).
  - **Firebase Realtime Database (Free Spark Plan)** or **Supabase (Free Tier)** for Multiplayer room matchmaking (4-digit room codes), asynchronous challenge seeds, real-time trap synchronization, and player profile cloud backup (using a simple Player Name + unique Recovery Code / PIN so no paid auth or Apple ID is required).
- **Audio & Tactile Feedback:** Web Audio API synthesized/bundled cheerful sound effects (with an iOS Safari audio-unlock handler on first touch) + visual micro-shakes/glow pulses (as a cross-device substitute where iOS Safari restricts the Vibration API).

---

# 1. Visual Identity & Theme ("Candy / Juicy")
- **Aesthetic:** Vibrant, glossy, playful candy/jelly blocks on a clean, high-contrast board designed for one-handed iPhone portrait play.
- **Color Palette:** 5 distinct, saturated block colors: Roșu-Zmeură (Red), Albastru-Afină (Blue), Galben-Lămâie (Yellow), Verde-Măr (Green), Mov-Prună (Purple).
- **Juice & Feedback:**
  - Subtle bounce/squash animation when a piece snaps onto the grid.
  - Glossy highlights on blocks and satisfying particle bursts + floating Romanian score popups (e.g., `+200`, `Culoare Perfectă! x2`) when lines clear.
  - Screen shake and celebratory visual banners on multi-line combos or Color Match bonuses.

---

# 2. Core Gameplay Mechanics
- **Grid:** 8x8 square board. No gravity—blocks stay where placed until a full horizontal row or vertical column is completed.
- **Piece Tray:** At the bottom of the screen, the player is dealt a set of **3 polyomino pieces** (1x1, 1x2, 1x3, 2x2, 3x3, L-shapes, T-shapes, etc.). A new set of 3 pieces spawns only after all 3 current pieces have been placed.
- **Touch Controls (Optimized for iPhone Touchscreens):**
  - **Tap on a piece in the tray:** Rotates the piece **90 degrees clockwise** with a smooth animation and crisp click sound.
  - **Drag & Drop:** Touch-dragging a piece lifts it **above the user's finger** (vertical touch offset so the thumb never hides the piece) and displays a translucent ghost preview on valid grid cells before releasing.
- **Line Clearing & Color Bonus:**
  - Completing one or more full rows/columns simultaneously clears those blocks and awards points (with exponential multipliers for 2, 3, or 4+ lines cleared at once).
  - **Color Match Bonus:** If a cleared row or column consists entirely of blocks of a **single color**, award **2x Double Points** and trigger a special *"Explozie de Culoare! x2"* visual/audio effect.
- **Game Over Condition (Standard):** Occurs when none of the remaining pieces in the tray can fit anywhere on the grid (even after rotation).

---

# 3. Game Modes

## A. Solo Campaign (`Campanie` — Driven by `public/ghicitori.json`)
- Progressive level map dynamically loaded from `/ghicitori.json` so new riddles and levels can be added simply by editing the JSON file.
- **JSON Schema for `ghicitori.json`:**
  ```json
  [
    {
      "nivel": 1,
      "titlu": "Începutul Dulce",
      "ghicitoare": "Sunt culoarea cerului senin și a mării adânci. Adună 15 picături din mine înainte să se termine mutările!",
      "indiciu": "Sparge linii care conțin blocuri Albastre.",
      "tip_provocare": "colectare_culoare",
      "culoare_tinta": "albastru",
      "cantitate_tinta": 15,
      "limita_mutari": 20,
      "limita_secunde": null,
      "obstacole_initiale": [],
      "nume_artefact": "Cristalul Apei",
      "prag_stele": [500, 1000, 1800]
    }
  ]

  # Voice Commentary & Encouragement System (Romanian Voice / TTS)
Add a warm, enthusiastic Romanian voice commentary system (`ro-RO`) that reacts naturally to milestones and tension without becoming repetitive:
- **Level / Objective Completed:** Varied celebratory lines in Romanian (e.g., *"Bravo!"*, *"Superb, ai trecut mai departe!"*, *"Foarte tare!"*).
- **Combos & Big Plays:** Energetic praise lines for multi-line combos or Color Match bonuses (e.g., *"Ești un geniu!"*, *"Ești cel mai tare!"*, *"Ce mutare!"*).
- **Encouragement Under Pressure:** Supportive lines when moves/time run low, the grid is nearly full, or a trap hits (e.g., *"Hai că poți!"*, *"Nu te opri, găsești tu locul!"*).
- **Smart Pacing & Toggle:** Randomize phrases within each category, enforce a cooldown between spoken lines so voice never spams or overlaps awkwardly, unlock speech synthesis on first touch for iOS Safari, and provide an independent **Voce Încurajatoare** toggle in Romanian Settings.