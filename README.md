# Wandering the Hedges

**Wandering the Hedges** is a cozy, first-person maze adventure built for the browser. Explore a growing series of hedge mazes, follow the golden trail of where you have wandered, and find a new animal friend at the end of each level.

The project uses vanilla HTML, CSS, and JavaScript with no build step or runtime dependencies.

## Features

- 50 unique, seeded maze levels
- First-person raycast-style 3D rendering
- A friendly animal waiting at each maze's farthest reachable point
- Golden trail markers showing the paths already explored
- Keyboard and on-screen touch controls
- Responsive desktop and mobile layouts
- Reduced-motion support for the level-completion celebration
- Accessible live announcements for found animals
- Direct level selection through a URL parameter

## How to Play

1. Open the game and select **Let's explore**.
2. Find a route through the hedge maze.
3. Reach the animal at the end of the maze.
4. Select **Next adventure** to continue.

After all 50 friends have been found, the next button restarts the journey.

## Controls

### Keyboard

| Action | Keys |
| --- | --- |
| Move forward | `W` or `Up Arrow` |
| Move backward | `S` or `Down Arrow` |
| Strafe left | `A` |
| Strafe right | `D` |
| Turn left | `Left Arrow` or `Q` |
| Turn right | `Right Arrow` or `E` |

The `W`, `A`, `S`, and `D` keys also provide movement and strafing controls.

### Touch

On smaller screens, use the on-screen arrow buttons below the game viewport. The controls support turning, moving forward and backward, and strafing.

## Running the Game

You can open `index.html` directly in a modern browser.

For a local web server, run one of these commands from the project directory:

```powershell
# Python 3
python -m http.server 8000
```

```powershell
# Node.js
npx serve .
```

Then visit `http://localhost:8000`.

## Starting at a Specific Level

Use the `level` query parameter to start at one of the 50 levels:

```text
index.html?level=1
index.html?level=25
index.html?level=50
```

Invalid or out-of-range values fall back to level 1.

## Project Structure

```text
index.html  # Page structure, overlays, controls, and UI
styles.css  # Layout, visual theme, and responsive styles
game.js     # Maze generation, rendering, movement, and game state
LICENSE     # MIT license
```

## How It Works

Each level is generated from a deterministic seed. The game carves paths through a grid-based maze using a depth-first generator, then chooses the farthest reachable open cell as the animal's location.

During rendering, the game casts a ray for each canvas column to calculate wall distances, draws a textured hedge wall, and displays the player trail and animal sprite in the scene.

## Browser Support

Use a current version of Chrome, Edge, Firefox, or Safari. Emoji rendering and font availability may vary slightly between operating systems.

## License

This project is licensed under the [MIT License](LICENSE).
