# Star Wars Enhancements for SWADE

A local Foundry VTT module for **Savage Worlds Adventure Edition (SWADE)**, targeting **Foundry V14 / SWADE 6.0.4**. The SWADE Star Wars Companion can be enabled alongside it.

## Local installation

Copy or symlink this repository into your Foundry user data directory as `Data/modules/star-wars-enhancements-swade`, with `module.json` at the top level. For the default Linux location, run this from the repository:

```sh
ln -s "$PWD" "$HOME/.local/share/FoundryVTT/Data/modules/star-wars-enhancements-swade"
```

Restart Foundry, open your SWADE world, and enable **Star Wars Enhancements for SWADE** in **Manage Modules**.

## Journal pages

Open an existing journal and choose **Add Page**. In the **Create Page** dialog, set **Type** to **Datapad**, **Large Datapad**, or **Bounty**. The new page uses the usual journal text editor and inherits the journal’s permissions. Use the editor to add content or replace the bounty image.

## GM canvas tools

Open **Token Controls** on the left side of the canvas.

- **Hyperspace transition** runs **Quick Jump** (entry then exit), **Enter Hyperspace** (entry only), or **Exit Hyperspace** (exit only). Select a destination and start the jump; the bundled clips play over the current view before the destination activates. Override either clip with a scene that has a short video as its initial level’s background, with **Token Vision** off. Skipping a clip or failing to play it uses Foundry’s native transition at arrival.
- **Toggle token hologram** adds or removes the cyan glow, scanlines, and flicker on each selected token. Install and enable [Token Magic FX](https://foundryvtt.com/packages/tokenmagic) and its dependency libWrapper. Token Magic FX 0.8.4 is the reference V14 release. Unrelated Token Magic filters stay in place.

The launching GM advances the hyperspace stages. Slow player clients can miss part of a clip and will still be sent to the destination. Reloading and joining after the jump use the world’s active destination scene.

For a holding scene between **Enter Hyperspace** and **Exit Hyperspace**, set its background to `modules/star-wars-enhancements-swade/assets/upstream/artwork/hyperspace.png` and select it as the destination of the entry jump.

## Development

Run `node --test` from the repository. See the [porting research](docs/porting-research.md) for upstream behavior, source attribution, and live-world acceptance checks.

## License

The module code uses the [MIT License](LICENSE). The bundled artwork and fonts have separate [credits and license information](assets/upstream/README.md).

## Credits

- [StarWarsFFG-Enhancements](https://github.com/wrycu/StarWarsFFG-Enhancements) by wrycu and contributors, the source of the original workflows and hologram configuration.
