# Star Wars Enhancements for SWADE

A local Foundry VTT module for **Savage Worlds Adventure Edition (SWADE)**, targeting **Foundry V14 / SWADE 6.0.4**. The SWADE Star Wars Companion can be enabled alongside it.

## Local installation

Copy or symlink this repository into your Foundry user data directory as `Data/modules/star-wars-enhancements-swade`, with `module.json` at the top level. For the default Linux location, run this from the repository:

```sh
ln -s "$PWD" "$HOME/.local/share/FoundryVTT/Data/modules/star-wars-enhancements-swade"
```

Restart Foundry, open your SWADE world, and enable **Star Wars Enhancements for SWADE** in **Manage Modules**.

## GM tools

Open **Token Controls** on the left side of the canvas.

- **New datapad journal** creates a Datapad, Large datapad, or Bounty as a private, editable journal. Use the journal editor to add content or replace the bounty portrait. Share the finished handout using Foundry’s journal permissions or **Show Players**.
- **Hyperspace transition** runs **Quick Jump** (entry then exit), **Enter Hyperspace** (entry only), or **Exit Hyperspace** (exit only), then activates the selected destination. For each clip, create a scene, turn off **Token Vision** in its **Visibility** settings, and set a short MP4 or WebM (up to 20 seconds) as the initial scene level’s background. Scenes named `Hyperspace (Enter)` and `Hyperspace (Exit)` are selected automatically. Clip scenes and the destination should be separate scenes. To stay in hyperspace between jumps, select a holding scene as the destination for **Enter Hyperspace**. Blank clip slots use Foundry’s native transition; the module does not bundle video.
- **Toggle token hologram** adds or removes the cyan glow, scanlines, and flicker on each selected token. Install and enable [Token Magic FX](https://foundryvtt.com/packages/tokenmagic) and its dependency libWrapper. Token Magic FX 0.8.4 is the reference V14 release. Unrelated Token Magic filters stay in place.

The launching GM advances the hyperspace stages. Slow player clients can miss part of a clip and will still be sent to the destination. Reloading and joining after the jump use the world’s active destination scene.

## Development

Run `node --test` from the repository. See the [porting research](docs/porting-research.md) for upstream behavior, source attribution, and live-world acceptance checks.

## License

This project uses the [MIT License](LICENSE).

## Credits

- [StarWarsFFG-Enhancements](https://github.com/wrycu/StarWarsFFG-Enhancements) by wrycu and contributors, the source of the original workflows and hologram configuration.
