# Trapbound — 2D browser platformer

A small original trap-platformer prototype built with plain HTML, CSS and JavaScript Canvas. It is inspired by the broad 2D platformer genre, not a copy of Level Devil's proprietary assets or code.

## Run locally

### Option A: VS Code + Live Server
1. Open this folder in Visual Studio Code.
2. Install the **Live Server** extension if you do not have it.
3. Right-click `index.html` → **Open with Live Server**.

### Option B: Python local server
Open a terminal in this folder and run:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

You can also open `index.html` directly in a modern browser.

## Controls
- `A` / `D` or `←` / `→`: move
- `Space`, `W` or `↑`: jump
- Restart button: restart current level
- On touch screens: tap upper canvas to jump; hold lower left/right side to move

## Files
- `index.html` — page structure and HUD
- `style.css` — visual styling and responsive layout
- `game.js` — game loop, movement, collision, traps, levels and sound effects

## Customize
Open `game.js` and edit the `levels` array near the top:
- `start`: player start coordinates
- `door`: exit door coordinates
- `platforms`: solid surfaces
- `spikes`: visible spikes
- `hidden`: triggered spikes
- `movers`: moving circular saw hazards

Canvas dimensions are 960 × 540. The game uses no external game engine or JavaScript library.
