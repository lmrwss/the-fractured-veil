# The Fractured Veil

A third-person action RPG that runs in the browser, made with Three.js. The story starts with a missing rider in a rain-soaked city ward and runs through five districts, five bosses and two endings.

![The fight with Kagero in Kurosawa Ward](docs/screenshot.jpg)

## Play it locally

```
npx --yes serve -l 5173 --no-clipboard .
```

Open http://localhost:5173. Opening `index.html` straight from disk does not work, because browsers block loading the models that way. You need a desktop browser, a keyboard and a mouse; there are no touch controls. The game saves in the browser.

- `/viewer.html` shows every character, move, weapon and district.
- `/ui_preview.html` is the interface on its own, with pretend data.

## Change it

Edit the files in `src/` or `data/assets.json`, then run `node tools/build.mjs`. It writes `index.html` and `viewer.html`, so do not edit those two by hand.

- [HANDOFF.md](HANDOFF.md): how the code is laid out, what was tested, what is left
- [assets/README.md](assets/README.md): how to add your own models
- `art/`: Blender sources and build scripts for the districts and the katana

## Contributors

Development of The Fractured Veil included AI assistance from **Claude**, **Codex**, and **Antigravity**.

## Credits

The characters are recoloured VRoid Studio sample models that stand in for final art. Sources and terms are in [assets/models/CREDITS.md](assets/models/CREDITS.md). Libraries: [Three.js](https://threejs.org) and [three-vrm](https://github.com/pixiv/three-vrm).
