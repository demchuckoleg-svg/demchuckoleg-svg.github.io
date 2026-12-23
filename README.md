# demchuckoleg-svg.github.io

Personal landing page. One swarm of particles builds an object for each game, then lands as the pixels of real gameplay. Live at https://demchuckoleg-svg.github.io

No build step and no dependencies. Pushing to `main` updates the site.

- `index.html`: the page, its text and styles
- `swarm.js`: the particles (WebGL2, simulated on the graphics chip) and the clips
- `media/`: one `.mp4` and one `.webp` poster per game. Replace a file, keep its name, and the page picks it up
- `media/robot.bin`: Cogfall's real robot, exported from the game's model

To add a game, copy a `<section class="game">`, draw its object in `draw` inside `swarm.js`, and add its clip.

Design groundwork: the [unslop](https://heydamir.design/unslop) skill by Damir Sokolovsky, CC BY 4.0.
