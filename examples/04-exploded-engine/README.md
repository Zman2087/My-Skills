# 04 · A V12, from the road to the crankshaft

Built like a car commercial, as a web page. The page opens on a drone shot of a coupe on a mountain pass at dusk,
playing by itself. Then your scroll takes over: the car comes through the bend towards you, the bonnet turns to a
wireframe and opens onto the engine bay. Inside the bay the filmed engine becomes a 3D one, at the same size and
angle, and it lifts up and out of the car as the car drops away. It runs, cut open so you can watch the pistons, then
comes apart slowly. While it is apart you can drag it any way and click any part to see what it does. It goes back
together, and you can turn it once more at the end.

Built with `website-build` (its one-round intake, `references/intake.md`), `motion-dev` and `nano-banana` (stills,
and `scripts/omni-video.mjs` for the film). Serve the folder and scroll: `npx serve examples/04-exploded-engine`.

## How it is made

1. **Stills** (Nano Banana 3): the pass from above, the car on the road, and the same frame with the bonnet cut away.
2. **Film** (Gemini Omni 1.2 Flash): the drone shot from the first still, and the car shot from the second with the
   cutaway as its last frame. Joined, re-encoded with short keyframe gaps and no audio; phones get a 960-wide file.
   The drone shot plays once on load; scroll scrubs the car shot.
3. **The hand-off**: the 3D engine is drawn at the film's camera angle. The two red cam covers were measured in the
   film's last frame (`BAY` in `src/engine3d.js`), and the canvas is scaled and moved so the 3D covers land on
   them. Lifting it out eases that back to the normal framing.

To make another page like this, follow recipe A in `skills/website-build/references/recipes.md` and start from
these files: swap the film, re-measure `BAY`, and build the new product's parts in `src/engine3d.js`.
4. **The 3D engine** is built in code with three.js (`src/engine3d.js`): a 60° V12, two banks of six, one crankshaft
   with six throws and an even firing order. Each piston sits where its rod and the crank put it, every frame, at
   900 rpm slowed fifty times. The belt is the outline around its three pulleys. Build with
   `cd src && npm install && npm run build`.

## Checks

| Check | Result |
|---|---|
| slopscan | 0 FAIL |
| sloplint | 0 FAIL |
| Console | No errors on desktop or phone |
| Drag and click | Drag turns the engine while it is apart and at the end; a label or a part opens its card |
| Reduced motion, no JS, no WebGL | The car cutaway, the captions and three stills of the engine |
| Phones | Own framing for the road and car, and the engine sized for portrait |

| In the bay, lifting out | Apart, a part clicked |
|---|---|
| ![The 3D engine lifting out of the filmed engine bay](media/handoff-desktop.jpg) | ![The 3D V12 taken apart, with the crankshaft card open](media/apart-desktop.jpg) |

Film (no sound): [media/v12-engine.mp4](media/v12-engine.mp4).

## Limits

- The road, the car and the film are AI-generated, of a fictional car. The filmed engine and the 3D one are close, not
  identical: the 3D one is simpler.
- The 3D engine is generic and simplified: no timing chains, wiring, fuel rails or valves.
- Turning it is a real 3D view, so it needs WebGL. Without it, the page shows stills.
