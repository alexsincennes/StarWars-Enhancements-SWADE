# Star Wars Enhancements for SWADE

A Foundry VTT module for **Savage Worlds Adventure Edition (SWADE)** that adds editable datapads and bounties, hyperspace scene transitions, and token holograms. It ports features from [StarWarsFFG-Enhancements](https://github.com/wrycu/StarWarsFFG-Enhancements) and targets **Foundry V14 / SWADE 6.0.4**. The SWADE Star Wars Companion can be enabled alongside it.

## Installation

On the Foundry VTT **Setup** screen, go to **Add-on Modules** and click **Install Module**. Paste the following link into the **Manifest URL** field and click **Install**:

```text
https://github.com/alexsincennes/StarWars-Enhancements-SWADE/releases/latest/download/module.json
```

If prompted, click **Install selected Dependencies Automatically** to install [Token Magic FX](https://foundryvtt.com/packages/tokenmagic) and its dependency [libWrapper](https://foundryvtt.com/packages/lib-wrapper).

Launch your SWADE world as a GM and open **Settings → Module Management** in the sidebar. Check **Star Wars Enhancements for SWADE** and click **Activate** if Foundry prompts you to enable its dependencies. Click **Save Module Settings** and confirm the reload.

## Journal pages

Open an existing journal and choose **Add Page**. In the **Create Page** dialog, set **Type** to **Datapad**, **Large Datapad**, or **Bounty**. The new page uses the usual journal text editor and inherits the journal’s permissions. Use the editor to add content or replace the bounty image.

## GM canvas tools

Open **Token Controls** on the left side of the canvas.

- **Hyperspace transition** runs **Quick Jump** (entry then exit), **Enter Hyperspace** (entry only), or **Exit Hyperspace** (exit only). Select a destination and start the jump; the bundled clips play over the current view before the destination activates. Override either clip with a scene that has a short video as its initial level’s background, with **Token Vision** off. Skipping a clip or failing to play it uses Foundry’s native transition at arrival.
- **Toggle token hologram** adds or removes the cyan glow, scanlines, and flicker on each selected token. Unrelated Token Magic FX filters stay in place.

The launching GM advances the hyperspace stages. Slow player clients can miss part of a clip and will still be sent to the destination. Reloading and joining after the jump use the world’s active destination scene.

For a holding scene between **Enter Hyperspace** and **Exit Hyperspace**, set its background to `modules/star-wars-enhancements-swade/assets/upstream/artwork/hyperspace.png` and select it as the destination of the entry jump.

## Development

Run `node --test` from the repository.

## License

The module code uses the [MIT License](LICENSE). The bundled artwork and fonts have separate [credits and license information](assets/upstream/README.md).

## Credits

- [StarWarsFFG-Enhancements](https://github.com/wrycu/StarWarsFFG-Enhancements) by wrycu and contributors, the source of the original workflows and hologram configuration.
