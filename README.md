# 🍬 Bomboane Bloc — Puzzle Dulce (PWA)

Joc puzzle mobil colorat, cu blocuri lucioase de jeleu, **100% în limba română**, optimizat pentru **iOS Safari (iPhone & iPad, mod portret cu o singură mână)** ca **Progressive Web App (PWA)** — fără Xcode, fără cont Apple Developer și cu găzduire 100% gratuită.

🎮 **Joacă live acum:** https://scaevola1981.github.io/Puzzle-Tetris/

---

## ✨ Funcționalități principale

### 1. Gameplay Candy 8×8 optimizat pentru ecran tactil
- **Tablă 8×8** fără gravitație, cu 5 culori saturate de jeleu (*Roșu-Zmeură*, *Albastru-Afină*, *Galben-Lămâie*, *Verde-Măr*, *Mov-Prună*) și obstacole (*Caramel* și *Gheață*).
- **Control cu o singură mână (iPhone/iPad):**
  - **Atingere scurtă (Tap)** pe o piesă din tavă → rotire **90°** în sensul acelor de ceasornic.
  - **Tragere & Plasare (Drag & Drop)** → piesa se ridică deasupra degetului (offset vertical) și afișează previzualizare fantomă pe celulele valide + evidențiere aurie a liniilor ce urmează să se spargă.
- **Bonusuri & Feedback vizual:**
  - Multiplicator exponențial la 2, 3 sau 4+ linii sparte simultan.
  - **Explozie de Culoare! ×2** atunci când o linie completă este formată dintr-o singură culoare.
  - Animații bounce/squash, particule colorate, screen shake și popup-uri în română.

### 2. Moduri de joc
- **Campanie cu Ghicitori (`public/ghicitori.json`):** 10 niveluri progresive cu ghicitori, indicii, 5 tipuri de provocări, limite de mutări/timp, **blocuri random progresive pe tablă** (0 → 20 blocuri pe măsură ce avansezi), sistem 1–3 stele și artefacte colecționabile.
- **Joc Clasic (8×8 Infinit):** cu salvare automată mid-game în `localStorage`.
- **Multiplayer Dual-Mode:**
  - **Provocare Asincronă:** coduri `BB-...` și link-uri directe (`?provocare=...`) cu seed determinist — toți prietenii primesc exact aceeași secvență de piese.
  - **Cameră 1v1 Live:** coduri din 4 cifre și 3 capcane interactive (*🧊 Capcană de Gheață*, *🎁 Blocuri Surpriză*, *☁️ Ceață Dulce*). Funcționează local (2 tab-uri sau contra *Botului Cofetar*) și online între telefoane diferite prin Firebase Realtime Database (plan gratuit Spark).

### 3. Audio & Voce Încurajatoare (Română)
- Efecte sonore sintetizate prin Web Audio API cu deblocare automată la prima atingere pe iOS Safari.
- **Sistem Vocal Românesc (`src/engine/voice.ts`):**
  - Redă înregistrări reale din `public/audio/voce/` (`Combo_mutare.mp3.m4a`, `nivel_nou.mp3.m4a`), salvate și în cache-ul offline PWA.
  - Fallback automat la voce românească TTS (`ro-RO`) cu cooldown inteligent și buton independent **Voce Încurajatoare** + **Testează Vocea** în Setări.

### 4. Persistență & Backup Profil (fără parolă / Apple ID)
- Salvare instantanee locală (`localStorage`).
- Profil cu **Nume** + **Cod Unic de Recuperare (PIN)**, export/import offline și suport pentru sincronizare în cloud prin Firebase Realtime Database (plan gratuit).

---

## 📱 Instalare pe iPhone / iPad (PWA Full-Screen)

1. Deschide **Safari** pe iPhone/iPad și accesează: **https://scaevola1981.github.io/Puzzle-Tetris/**
2. Apasă butonul **Distribuie** (pătratul cu săgeata în sus).
3. Selectează **Adaugă pe ecranul principal** (*Add to Home Screen*) → **Adaugă**.
4. Deschide aplicația **Bomboane Bloc** de pe ecran — rulează full-screen și funcționează și **offline**.

---

## 🛠️ Rulare locală & Personalizare

```bash
npm install
npm run dev      # Server local (inclusiv pe rețeaua Wi-Fi pentru testare pe iPhone)
npm run build    # Verificare TypeScript + build de producție
```

- **Adăugare niveluri noi în Campanie:** editează direct [`public/ghicitori.json`](public/ghicitori.json).
- **Adăugare înregistrări vocale noi:** pune fișiere `.m4a` / `.mp3` în `public/audio/voce/`, leagă-le în `src/engine/voice.ts` și adaugă-le în `public/sw.js`.
- **Multiplayer 1v1 online între telefoane (opțional, gratuit):** adaugă URL-ul bazei tale Firebase Realtime Database (Spark Plan) în secretul GitHub Actions `VITE_FIREBASE_DB_URL` (vezi `.env.example`).

---

## 📋 Istoric Iterații (Changelog)

### Iterația 34 — Campanie Candy Swap cu 20 Nivele Provocatoare, Obstacole Gheață & Caramel, Voce Google Gemini (Aoede) & Clasament Candy Swap (`v1.34.4`)
- Extins modul **🍬 Candy Swap (Match-3)** într-o campanie dedicată de **20 de nivele cu dificultate ridicată** (`src/engine/match3Levels.ts`, `Match3Screen.tsx`), cu hartă proprie, deblocare progresivă (`1 → 20`), progres salvat (`0–60 ⭐`) și **tab dedicat în Clasamentul Global** (`LeaderboardScreen.tsx`, `leaderboard.ts`) sincronizat live prin Firebase.
- Adăugate obstacole tactice în motorul Match-3 (`match3Logic.ts`): **❄️ Gheață** (blochează mutarea celulei până la spargerea într-o linie 3+) și **🍯 Caramel** (celulă solidă ce se sparge la match-uri adiacente sau prin Bomboane Speciale), animații fluide de swap (`m3SwapGlide` / `m3SwapBounceBack`), zbor lin al figurinelor (`1.15s`) și 5 nivele contra-cronometru (`6, 11, 14, 17, 19`).
- Adăugată regula strategică pe Nivelele 21–40 (colectare figurine doar la închiderea liniei cu culoarea/figurina potrivită) și integrate 6 replici principale cu vocea **Google Gemini 3.8 Flash TTS (`Aoede`)**.

### Iterația 33 — Mod Nou „Candy Swap (Match-3)”, 26 Replici Vocale ElevenLabs, 4 Melodii de Fundal & Echilibrare 3 Stele (`v1.33.3`)
- Adăugat modul dedicat **🍬 Candy Swap (Match-3)** pe Ecranul Principal (`match3Logic.ts`, `Match3Screen.tsx`): glisare/swap animat lin (inclusiv ricoșeu la mutări invalide), gravitație cu cascade, bomboane speciale (Dungată, Explozivă 3×3, Curcubeu), panou de colectare figurine cu zbor în arc + starburst, fascicule luminoase, popup-uri scor și steluțe animate cu explozie aurie la victorie.
- Generate și integrate **26 de replici vocale de studio în română** cu **ElevenLabs (`eleven_multilingual_v2`, duo Brian + Lily)** + **8 replici funny** în `public/audio/voce/` + `src/engine/voice.ts` (Web Audio API partajat cu `soundEngine`, zero voce robotică).
- Generate **3 melodii noi de fundal** cu ElevenLabs (`muzica_candy.mp3` — *Cofetăria Veselă*, `muzica_cristal.mp3` — *Palatul Cristalelor*, `muzica_chill.mp3` — *Vacanță Dulce*) + selector de melodie în **Mixerul Audio (`🔊`)** (`music.ts`, `AudioMixerModal.tsx`).
- Simplificate vizual Nivelele 21–40 (potrivire 1-la-1 culoare ↔ figurină, etichetă `🎯 COLECTEAZĂ`), reparat `VictoryConfetti` full-screen și adăugat **Bonus de Eficiență** (`+120 pct / mutare rămasă`, `+25 pct / secundă rămasă`) + recalibrare praguri 3 stele pe 26 de nivele.

### Iterația 32 — Etapa 2 Campanie („Palatul Cristalelor”, Nivelele 21–40), Figurine 3D Animate & Mesaje de Încurajare (`v1.32.3`)
- Adăugate **20 de nivele noi (21–40)** în Campanie cu **5 figurine 3D vectoriale** (Diamant, Stea, Rubin, Smarald, Ametist), progresie crescătoare de dificultate (1 → 5 figurine, mutări, cronometru, obstacole), deblocare strictă după nivelele 1–20 și al doilea tablou-puzzle **„Palatul Cristalelor”** (`v1.32.0`).
- Adăugată **animația de transport în arc** a figurinelor din liniile sparte către contorul din HUD cu efect starburst și sunet cristalin la impact (`v1.32.1`).
- Extinse **mesajele instant de încurajare** de 1 secundă (**`BUN!`** — 1–2 linii, **`SUPERB!`** — 3 linii, **`FANTASTIC!`** — 4+ linii) și în **modul Campanie** (inclusiv pe toate nivelele 21–40) (`v1.32.3`).

### Iterația 31 — Cod Scurt din 4 Cifre & Trimitere Directă a Scorului pe WhatsApp în Provocare Asincronă (`v1.31.0`)
- La finalul unei runde din **Provocare Asincronă**, jocul generează automat un **cod scurt din 4 cifre** (salvat în Firebase + fallback local) care păstrează exact același `seed` (aceeași tablă și exact aceeași secvență de piese) și scorul țintă.
- Butonul **„Trimite Scorul pe WhatsApp”** deschide direct aplicația **WhatsApp** (`https://wa.me/?text=...`) cu mesajul care conține **doar scorul și codul din 4 cifre** (fără link-ul jocului).
- Prietenul introduce cele 4 cifre la **Multiplayer → Provocare Asincronă → Acceptă Provocarea** și joacă 100% egal în șanse pe exact aceleași piese.

### Iterația 30 — Mesaje Instant de 1 Secundă în Joc Clasic (`BUN!`, `SUPERB!`, `FANTASTIC!`) & Curățare Afișaj (`v1.30.1`)
- În modul **Joc Clasic**, spargerea simultană a mai multor linii afișează acum timp de **1 secundă** un mesaj central animat și luminos: **`BUN!`** (2 linii), **`SUPERB!`** (3 linii) și **`FANTASTIC!`** (4+ linii).
- Înlăturat afișajul vizual **Combo** (`comboHero` și bannerul `🔥 Combo x...`) pentru o tablă mai curată.

### Iterația 29 — Buton Dedicat de Actualizare Ulterioară (După Refuz) & Verificare Manuală (`v1.29.0`)
- Dacă un jucător refuză inițial o actualizare (*„Rămân pe versiunea actuală”*), aplicația păstrează versiunea nouă disponibilă în fundal și afișează un buton dedicat **`✨ Actualizare disponibilă (vX.Y.Z)`** pe **Ecranul Principal** (sub `Zilnic | Clasament`), astfel încât jucătorul să poată actualiza oricând ulterior cu o singură atingere.
- Adăugată secțiunea **Versiune aplicație** în **Profil** (`ProfileModal.tsx`) cu buton **`Actualizează acum`** (când există un update în așteptare) sau **`Verifică actualizări`** manual.

### Iterația 28 — Tabel Live „Nume VS Nume” & Modal „VICTORIE!” cu Confetti în Multiplayer 1v1 (`v1.28.2`)
- Eliminat vechiul afișaj separat de scor în Multiplayer 1v1 și înlocuit cu un tabel live în timp real **`Nume Jucător VS Nume Jucător`** (cu coroană 👑 pe lider și sincronizare mai rapidă la 800ms) direct deasupra tablei 8×8.
- La finalul oricărui duel 1v1 apare modalul **`🎉 VICTORIE!`** cu **Explozie Confetti** și numele mare evidențiat al câștigătorului (`🏆 Nume Câștigător`) + buton **Revanșă**.
- Rezolvat bug-ul de soft-lock când o capcană (*Gheață* / *Blocuri Surpriză*) bloca ultimul loc disponibil de pe tablă — acum `isGameOver` se verifică reactiv și încheie imediat meciul pe ambele telefoane.

### Iterația 27 — Buton de Pauză (Max. 2/Nivel) pe Nivelurile Contra-Cronometru din Campanie (`v1.27.0`) (`06acd5b`)
- Adăugat butonul **⏸️ Pauză** cu contor (`2 → 1 → 0`) în HUD-ul nivelurilor contra-cronometru din Campanie (`GameScreen.tsx`).
- Oprește instant cronometrul și afișează modalul **Joc pe Pauză** (cu timp rămas, pauze rămase și buton **Continuă Jocul**); după epuizarea celor 2 pauze butonul se dezactivează pentru acea încercare.

### Iterația 26 — Modal de Notificare Actualizări (Acceptă / Rămân pe versiunea actuală) (`7d7e7fb`)
- Adăugat `public/version.json`, `src/version.ts` și componenta `UpdateModal.tsx` — când publicăm un update nou, fiecare jucător primește independent un modal cu lista noutăților și butoane **Acceptă și Actualizează** sau **Rămân pe versiunea actuală** (decizia se salvează local per dispozitiv, fără să afecteze ceilalți jucători).
- Actualizat `public/sw.js` (`v31`) astfel încât noul Service Worker să se activeze doar la apăsarea butonului **Acceptă**.

### Iterația 25 — Actualizare Sunet Spargere 1 Linie (V2) (`3a08a8b`)
- Înlocuit sunetul de spargere 1 linie cu `public/audio/spargere-o-linie-V2.wav` (`sound.ts`, `sw.js` v28).

### Iterația 24 — Animație Completare Linii −70% Mai Lentă (`eda4e52`)
- Încetinită cu 70% animația de completare a liniilor (fascicule luminoase `0.99s`, cioburi `1.46s`, popup scor `2.35s`, emblemă Combo `2.47s`) și sincronizate timeout-urile aferente (`sw.js` v27).

### Iterația 23 — Sunet Real WAV pentru Spargere 2+ Linii (Combo) (`111b457`)
- Înlocuit sunetul sintetizat de combo 2+ linii cu `public/audio/sunet-spargere-doua-linii.wav` prin Web Audio `AudioBuffer` (cu urcare subtilă de pitch pe 3+ linii / streak + cache offline în `sw.js` v26).

### Iterația 22 — Sunet Real WAV pentru Ratare Nivel / Final Mutări (`6b430c5`)
- Înlocuit sunetul sintetizat de Game Over / final mutări cu `public/audio/ratare-cerinte-nivel.wav` prin Web Audio `AudioBuffer` (controlat de Mixer-ul Audio + cache offline în `sw.js` v25).

### Iterația 21 — Explozie Confetti (Tunuri Laterale + Centru) & Steluțe Animate la Victorie (`3f81940`)
- Creată componenta `<VictoryConfetti />` pe `<canvas>` (60fps, cele 5 culori Candy + steluțe aurii, stil **Tunuri Laterale + Centru**, viteză lină -20%) integrată în modalul de Victorie (Campanie & Multiplayer 1v1).
- Adăugată animația de **steluțe care zboară din partea de jos** și se așază pe rând în locașurile lor (1, 2 sau 3 stele în funcție de scorul obținut pe nivel) cu halou auriu.

### Iterația 20 — Sunet Real WAV pentru Terminarea Nivelului / Victorie (`1eb401f`)
- Înlocuită fanfara sintetizată de victorie cu `public/audio/trecere-nivel-urmator.wav` prin Web Audio `AudioBuffer` (controlat de Mixer-ul Audio + cache offline în `sw.js` v22).

### Iterația 19 — Sunet Real WAV pentru Spargere 1 Linie (`7035a4c`)
- Înlocuit sunetul sintetizat de spargere 1 linie cu `public/audio/sunet-spargere-1-linie.wav` (decodat prin Web Audio `AudioBuffer` pentru latență zero pe iOS Safari și control de volum `−`/`+` din Mixer Audio, plus cache offline în `sw.js` v21).

### Iterația 18 — Sistem Complet de Câștigare Ajutoare (Skill, Stele, Zilnic & Realizări) (`75d216d`)
- **În nivel (Skill):** *Tablă Curată* → **JACKPOT (+1 🔨 +1 💣 +1 🔀)**; Combo 3+ linii / Explozie de Culoare ×2 → **+1 💣**; 2+ obstacole sparte într-o mutare → **+1 🔨**; Streak de 3 mutări cu linii → **+1 🔀**.
- **Campanie pe Stele:** 2 stele → **+1 🔨**; 3 stele → **+1 💣 +1 🔨** (afișate în modalul de Victorie).
- **Provocarea Zilei:** la 1.200 pct primești **Pachetul Zilei (+1 🔨 +1 🔀)**, iar la Streak de 3 zile primești bonus **+1 💣**.
- **Realizări (*Achievements*):** fiecare dintre cele 10 realizări deblocate oferă automat **+1 booster cadou** afișat în toast și în Profil.

### Iterația 17 — Power-Up-uri Tactice, 4 Teme Vizuale, 10 Realizări & Distribuire WhatsApp (`98ccde5`)
- **💥 Power-Up-uri (Boostere în joc):** **🔨 Ciocanul Dulce** (sparge 1 bloc/obstacol), **💣 Bomba de Jeleu** (curăță zona 3×3) și **🔀 Schimbă Tava** (3 piese noi) în Clasic, Campanie și Provocarea Zilei (se reîncarcă automat la combo-uri de 3+ linii sau Explozie de Culoare ×2).
- **🎨 4 Teme Vizuale deblocabile pe stele:** *Mov Regal*, *Cofetărie Roz* (3⭐), *Ocean Tropical* (9⭐) și *Neon Nocturn* (15⭐) în Profil/Setări.
- **🏅 10 Realizări & Trofee (`achievements.ts`):** deblocare automată cu notificare toast festivă și galerie completă în Profil.
- **📲 Distribuire Scor (`navigator.share`):** buton **Distribuie Scorul (WhatsApp)** la final de rundă cu mesaj preformatat + link direct spre joc.

### Iterația 16 — Scop General: Puzzle-ul „Castelul Bomboanelor” (20 piese 5×4) (`eca0852`)
- Creat tabloul ilustrat `public/icons/castel-puzzle.svg` și componenta interactivă `CastlePuzzleBoard.tsx` (grilă 5×4 = 20 de piese legate direct de cele 20 de niveluri ale Campaniei).
- Afișat ca **scop general** pe Ecranul Principal (preview compact) și ca puzzle complet interactiv în Campanie (fiecare nivel câștigat descoperă o nouă piesă din Castel, iar la Victorie apare badge-ul *„🧩 Piesa #N adăugată la Castelul Bomboanelor!”*).

### Iterația 15 — Clasament Global Top 10, Provocarea Zilei & Campanie Extinsă (20 Niveluri) (`297ee8f`)
- **🏆 Clasament Global Live (`LeaderboardScreen.tsx` & `leaderboard.ts`):** Top 10 prin Firebase pe 3 categorii (*Clasic*, *1v1 Live*, *Zilnic*) cu medalii 🥇🥈🥉, evidențierea jucătorului curent și actualizare automată la recorduri noi + reguli noi în `database.rules.json`.
- **📅 Provocarea Zilei (`daily_challenge`):** tablă și secvență de piese deterministe identice pentru toți jucătorii în fiecare zi (`DAILY-YYYY-MM-DD`), țintă zilnică `1.200 pct` și **Streak Zilnic 🔥**.
- **🗺️ Campanie Extinsă (20 Niveluri & 20 Artefacte):** dublat `public/ghicitori.json` (Nivelurile 11–20) cu 10 ghicitori și 10 artefacte noi în **Codex**.

### Iterația 14 — Logo Oficial 3D Candy & Iconițe PNG pentru iPhone Home Screen (`4beef5d`)
- Creat noul logo oficial `public/icons/logo.svg` + iconițe PNG de înaltă rezoluție (`apple-touch-icon.png` 180×180, `icon-192.png`, `icon-512.png`) pentru o iconiță impecabilă pe ecranul iPhone/iPad și în Ecranul Principal al jocului.

### Iterația 13 — VFX stil Block Blast (Previzualizare Culoare, Cuburi Sparte, Scor Curcubeu & Combo Hero) (`5443b9e`)
- **Previzualizare dinamică de culoare pe linii:** când tragi o piesă peste o poziție ce completează un rând/coloană, toate blocurile de pe acea linie se luminează în culoarea piesei tale.
- **Spargere în mini-cuburi lucioase** cu rotație și gravitație + fascicul luminos colorat exact în culoarea piesei plasate.
- **Scor animat care urcă fluid** (`requestAnimationFrame`) + gradient curcubeu la Combo Streak sau Record nou, emblemă mare lucioasă **`Combo 2 / 3`** și contur neon pe slotul activ din tavă.

### Iterația 12 — Mixer Audio (+ / −) pe Butonul de Sunet (`84119b3`)
- Apăsarea butonului de sunet (`🔊`) din Ecranul Principal sau direct din timpul jocului deschide **Control Sunet & Volum** (`AudioMixerModal.tsx`) cu butoane tactile **`−` / `+`** (0%–100%) separate pentru **Efecte Joc (VFX / SFX)** și **Muzică de Fundal**, plus toggle rapid **Voce Încurajatoare** și **Mut / Pornește Tot**.

### Iterația 11 — Mixaj Audio Echilibrat pentru iOS Safari (SFX puternice + Muzică discretă) (`6215dc3`)
- Rutat `muzica.mp3` printr-un Web Audio `GainNode` (18%) pentru a controla real volumul muzicii pe iPhone (unde iOS ignoră `audio.volume`).
- Amplificat volumul tuturor efectelor sonore (`sound.ts` cu `GainNode` 2.4× + `DynamicsCompressorNode` anti-distorsiune) astfel încât *Marimba Caldă*, *Picătură Dulce*, *Clopoțel Vesel*, *Explozie de Stele* și *Gheață Spartă* să se audă clar peste muzică.

### Iterația 10 — Coloană Sonoră MP3 Reală pe Fundal (`1afe2f6`)
- Integrată melodia MP3 `public/audio/muzica.mp3` în `src/engine/music.ts` (loop automat, volum echilibrat 26%, pauză automată când aplicația trece în background pe iPhone, cache offline în `sw.js` v12).

### Iterația 9 — Muzică de Fundal & Control Audio Complet (`fc99371`)
- Adăugat `src/engine/music.ts` — melodie veselă și liniștitoare de fundal (marimba + pad cald, ~105 BPM, volum echilibrat, pauză automată când telefonul intră în standby/background).
- Adăugat buton rapid **Muzică de Fundal (`🎵`)** pe Ecranul Principal și comutatoare independente pentru **Muzică de Fundal**, **Efecte Sonore** și **Voce Încurajatoare** în Setări.

### Iterația 8 — Ritm Animații -20% (mai fluide și mai clare) (`227cab4`)
- Încetinite cu 20% toate animațiile vizuale (`jellySnap`, fasciculele de spargere linii, particulele, popup-urile de scor, bannerele, rotirea pieselor, apariția tăvii și dialogurile) și sincronizate timeout-urile aferente.

### Iterația 7 — Paletă Audio Personalizată & Animații Fluide (`0f1baa0`)
- Integrată paleta de sunete aleasă din Laboratorul de Sunete (`src/engine/sound.ts`): **Marimba Caldă** la plasare (cu ridicare de ton pe streak), **Picătură Dulce** la rotire 90°, **Clopoțel Vesel** la 1 linie, **Explozie de Stele** la combo 2–3+ linii, **Curcubeu Magic** la Explozie de Culoare ×2 și **Gheață Spartă** la distrugerea obstacolelor.
- Adăugate animații noi fluide în `candy.css` și `GameScreen.tsx`: fascicule luminoase pe rândurile/coloanele sparte, pop elastic la rotirea pieselor, apariție secvențială a tăvii noi și puls animat pe scor.

### Iterația 6 — Firebase Realtime Database Live (Plan Gratuit Spark) (`b5c1bc1`)
- Conectată baza de date Firebase Realtime Database (`europe-west1`) pentru **Multiplayer 1v1 Live între telefoane diferite** (coduri 4 cifre, capcane în timp real, revanșă) și **Backup Profil în Cloud** prin cod PIN.
- Adăugate reguli dedicate de securitate în `database.rules.json` (acces strict pe `rooms/$roomCode` și `profiles/$recoveryCode`) + `firebase.json` și integrare directă în workflow-ul GitHub Pages.

### Iterația 5 — Multiplayer 1v1 Contra-Cronometru, Revanșă & Codex Artefacte (`ab91a93`)
- Adăugat selector de mod în **Hub Multiplayer** la crearea camerei 1v1: **Ultimul Supraviețuitor** vs. **Contra-Cronometru (2 min)** cu cronometru sincronizat live pe HUD.
- Adăugat **Sumar Final 1v1 comparativ** (*Tu vs. Adversar*: câștigător, scor final, linii sparte) și buton **Revanșă** sincronizat între ambii jucători.
- Adăugat comutator **Hartă / Codex** în Campanie (`CampaignMap.tsx`) cu galeria tuturor celor 10 artefacte (blocate/deblocate, stele, scor maxim) și legenda bonusurilor și capcanelor.

### Iterația 4 — Înregistrări vocale reale (`11f0e29`)
- Integrate înregistrările din `public/audio/voce/` (`Combo_mutare.mp3.m4a` pentru combo-uri/Explozie de Culoare/test și `nivel_nou.mp3.m4a` pentru victorie).
- Adăugate în cache-ul offline Service Worker (`sw.js` v5).

### Iterația 3 — Sistem Voce Încurajatoare `ro-RO` (`6e230d2`)
- Adăugat `src/engine/voice.ts` cu replici entuziaste randomizate, cooldown anti-spam și deblocare automată pe iOS Safari.
- Adăugat comutator independent **Voce Încurajatoare** pe Ecranul Principal și în fereastra Profil/Setări + buton **Testează Vocea**.

### Iterația 2 — Fix iOS Safe-Area & Dificultate progresivă în Campanie (`0454d82`)
- Eliminată banda albă de jos în modul PWA pe iPhone (`html/body` full-bleed `#1d0633`).
- Adăugat sistemul de **blocuri random progresive pe tablă** în Campanie (0 → 20 blocuri din `ghicitori.json`, fără rânduri/coloane deja pline).

### Iterația 1 — Versiunea inițială PWA & GitHub Pages (`b682427` → `00280f2`)
- Construit motorul de joc 8×8, tema Candy, controlul tactil iPhone, Campanie din `ghicitori.json` (10 niveluri), Mod Clasic cu auto-save, Multiplayer Asincron & 1v1 cu capcane, Profil cu PIN de recuperare și deploy automat pe GitHub Pages.
