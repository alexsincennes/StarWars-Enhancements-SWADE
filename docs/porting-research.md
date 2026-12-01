# Porting Star Wars FFG Enhancements to SWADE

**Recommendation:** Build a small SWADE module against the installed Foundry **14.370 / SWADE 6.0.4** pair. Port the editable journal templates, retain the three hyperspace jump modes with locally supplied media, and use Token Magic FX as an optional hologram dependency. The installed Star Wars Companion can remain enabled without becoming a dependency of the port. It matters for journal styling and is worth testing alongside the new module.

## Evidence and compatibility

- **Upstream baseline:** [StarWarsFFG-Enhancements 3.0.0](https://github.com/wrycu/StarWarsFFG-Enhancements/releases/tag/3.0.0), released March 29, 2026. Both the release tag and upstream `main` resolved to [`f83b120851ff3d40df4e68f28e8803eb608a71a5`](https://github.com/wrycu/StarWarsFFG-Enhancements/commit/f83b120851ff3d40df4e68f28e8803eb608a71a5). The [manifest][up-manifest] declares Foundry 13 minimum/verified, `starwarsffg`, and whole-module requirements for `fxmaster`, `lib-wrapper`, and `statuscounter`; it recommends `JB2A_DnD5e` and `tokenmagic`. Its nested relationship key is misspelled `compatability`; use [`compatibility`][core-manifest] in any new manifest. Upstream’s v13 release is evidence of its declared target, not of v14 operation.
- **Installed target:** A read-only audit identified the desktop app as [Foundry 14.370](https://foundryvtt.com/releases/14.370) from its app `package.json`. The installed `~/.local/share/FoundryVTT/Data/systems/swade/system.json` identifies `swade` 6.0.4 and sets Foundry minimum, verified, and maximum to 14. The [official SWADE listing](https://foundryvtt.com/packages/swade) corroborates the 6.0.4/V14 pairing. These are installation facts; there was no running-world compatibility test.
- **Companion:** The installed `~/.local/share/FoundryVTT/Data/modules/swade-star-wars/module.json` identifies **SWADE Star Wars Content** (`swade-star-wars`) 0.11.0, Foundry minimum 13/verified 14, and SWADE minimum 5.0.8/verified 6.0.2. It requires `swade-core-rules` and recommends `swade-scifi-companion`; it has its own content packs, startup scripts and `css/star-wars.css`. Its startup code customizes its compendium apps and handles world setup; no API from it is needed by the three features. It supplies no public source or download URL in the installed manifest. The [Daremo Publishing Companion page](https://daremo-publishing.itch.io/star-wars-savage-worlds-companion) describes the fan conversion PDF and is not the VTT module manifest. Whether the content module and its dependencies are active in a world was not checked.
- **Dependency boundary:** All three upstream feature files import a logger that reads `game.settings.get("starwarsffg", "enableDebug")`; replace that coupling. A whole-repo fork with only a manifest edit would still register a `libWrapper` wrapper on `game.ffg.RollFFG.prototype.toMessage` and initialize other unrelated features. The scoped code uses Foundry journals, scenes and tokens; Token Magic FX is the only direct third-party runtime dependency, and only for holograms. The installed FXMaster 8.4.2 is not called by these three features. See [shared utility][up-util], [upstream initialization][up-init], [ready hooks][up-root], and [FFG roll wrapper][up-roll].

## What the upstream code does

### Datapad and bounty journals

The GM-only `getSceneControlButtons` hook registers the Enhancements control group; **New Datapad Journal** invokes `create_datapad_journal()`. The legacy `Dialog` offers Datapad, Large Datapad, and Bounty. The first two create the HTML wrappers `.swdatapad` and `.swdatapadlarge`; Bounty renders `templates/datapads_bounty.html` inside `.swdatapad-wanted`. Create writes a world `JournalEntry` containing one embedded HTML text page, names the entry and page after the raw choice (`datapad`, `datapadlarge` or `bounty`), and opens the resulting journal. Cancel does not create anything. It does not grant ownership or push the handout to players; sharing is the normal Foundry journal workflow. See [GM hook][up-gm], [datapad tool][up-datapad-tool], [creator][up-datapads], [bounty markup][up-bounty], and the [versioned upstream walkthrough][wiki-datapad].

The bounty uses editable example data (Luke Skywalker, 10,000 credits, placeholder planet image, description, and subject/conditions table); it is not a bounty tracker or a SWADE Actor/Item integration. Styles supply the datapad frames, type, bounty scanlines and floated/tinted portrait. The two small layouts use a fixed 700px width and the large layout a 2250px minimum width. Upstream’s [Quench test][up-datapad-test] verifies creation and persisted wrapper HTML for regular Datapad and Bounty only. Its [release notes][up-datapad-history] record a previous bounty styling regression after editing, so an editor save-and-reopen check is important.

**Port implication:** Use [v14 `DialogV2`][core-dialog] and ordinary [JournalEntry][core-journal] documents; use [core sharing][core-share] with normal visibility. Keep presentation scoped to the datapad wrappers. The Companion’s installed `Data/modules/swade-star-wars/css/css-partials/star-wars-journal.css:9–24` targets `.editor-container` and `.sheet.journal-entry .journal-entry-content`, including background and `h1`/`h2`/`h3`/`figcaption` color, Star Jedi font and lowercasing. The installed v14.370 ProseMirror schema and attribute-capture code preserve `div` and classes (`common/prosemirror/schema.mjs:62–84`, `common/prosemirror/schema/attribute-capture.mjs:28–68`). Test the actual HTML, cascade and editor round trip with Companion enabled and disabled.

### Hyperspace transitions

The GM’s **Hyperspace Transition** tool invokes `select_hyperspace()`, which opens a legacy `FormApplication` listing world scenes by ID and name. It preselects literal scene names `Hyperspace (Enter)` and `Hyperspace (Exit)` and has a blank target initially. The wiki directs the GM to import the two transition scenes from `eFFG.SceneIdeas` or supply scenes with video backgrounds. The other sample destinations (`Ship (Hyperspace)`, `Ship (Space)`, `Space Combat`) and the wiki’s Parallaxia reference are optional scenery. See [tool][up-hyper-tool], [launcher and form][up-hyper-launcher], [form fields][up-hyper-template] and the [wiki instructions][wiki-hyper].

| Mode | Upstream sequence |
| --- | --- |
| Quick Jump (default) | View enter scene → play enter background once → view exit scene → play exit background once → view target. |
| Enter Hyperspace | View enter scene → play enter background once → view target. |
| Exit Hyperspace | View exit scene → play exit background once → view target. |

At `ready`, each enabled client subscribes to `module.ffg-star-wars-enhancements`. Submission emits `{type: "hyperspace", transition_type, hyperspace_enter, hyperspace_exit, target_scene}` and calls the same handler locally for the sender. The handler separately preloads all three scene IDs on each client (including an unused leg), hides `#loading` by setting `left: -10000`, calls `Scene.view()`, reads `canvas.primary.background.sourceElement`, disables looping, seeks to zero, calls `play()`, and waits for `onended`. It views the target and then clears that style. The code never calls `Scene.activate()`; world active-scene state is a distinct operation. To remain in hyperspace between two manual jumps, the GM chooses a holding scene as the first jump's target; the runner does not wait in the middle of a Quick Jump. See [socket/launch][up-hyper-launcher], [runner][up-hyper-run], [core socket relay][core-manifest], [local `Scene.view()`][core-view] and [world `Scene.activate()`][core-activate].

**Port implication:** Replace the legacy dialog and global loading-bar manipulation. For v14 scene-based parity, validate the destination and the specific legs in use; use [v14 preloading][core-preload] (`game.scenes.preload(sceneId, {broadcast: true})` when broadcasting, with optional `level`) and [canvas readiness][core-canvas]. Verify the actual v14 video source with imported or newly created scenes; v14 documents a distinct [primary background source accessor][core-background]. Missing IDs, image-only scenes, preload or `play()` rejection, and a video that never ends are unhandled upstream; use bounded completion, cleanup on all paths, and a fallback (for example, bypass failed media and continue to a valid target).

Define what repeated launches, late joins and clients that cannot view a scene should do. A GM-only button is not sender authentication: the [core module socket][core-manifest] relays arbitrary packets between clients, so a handler receiving a client-supplied `userId` should not treat it as authenticated. Use a GM-permission-checked world operation for authoritative shared state if needed. If late joiners and reloading clients should land on the destination, have a GM [activate][core-activate] the **final** scene once as a deliberate behavior change; its promise resolves on activation, not when every player canvas is ready.

Foundry added built-in scene transitions in [v14.356][core-transition-release]. `Scene.activate({viewOptions})` and `Scene.view()` can receive a [transition configuration][core-view-transition]; the [canvas transition overlay][core-transition] can also run around a scene switch. A native fade or wind for a GM-activated destination could avoid the custom socket entirely if a simple scene change is sufficient. V14.370's installed transition registry and canvas logic (`client/config.mjs:986–1079`, `client/canvas/board.mjs:1266–1296`) do not provide the paired full-screen videos or a holding scene; the built-in `hologram` is a whole-scene transition, separate from persistent token holograms.

### Token holograms

The GM gets a globe button in `controls.tokens.tools`. `convert_to_hologram()` warns and returns if `tokenmagic` is inactive or no token is controlled. It then inspects controlled placeables on the active layer for `hologram`. The visual is four stacked Token Magic filters, with no custom token texture or audio: oscillating cyan `outline` (`hologram`), blue `glow` (`myGlow`), CRT scanlines/noise with randomized seed (`myLines`), and blue/cyan color adjustment with an 800 ms opacity oscillation (`myAdjust`). See [control][up-holo-tool], [filter configuration][up-holo], and the [original release credit][up-holo-history].

Upstream checks each token separately but writes to **all selected placeables** inside each iteration, without awaiting the calls. `deleteFiltersOnSelected()` is invoked without a filter ID, and the Token Magic implementation clears **all** filters and animation flags in that case. This can remove unrelated effects or produce inconsistent results on mixed selections. The port should use stable module-specific IDs, snapshot each selected token’s initial state, and await `addUpdateFilters(token, params)` or `deleteFilters(token, id)` per token. Specify mixed selection behavior; toggling each token from its own initial state is closest to the apparent intent. See [Token Magic 0.8.4 API][tm-api], [selected addition][tm-selected], and [deletion implementation][tm-delete].

**Port implication:** `tokenmagic` was absent from the installed top-level module manifests. Token Magic FX [0.8.4][tm-release] declares Foundry 14 minimum / 14.363 verified in its [manifest][tm-manifest]; check the four filters on the actual 14.370 client. For the smallest parity port, use the separately installed API with an active/runtime check, a clear dependency message, and no effect on the other two features. An independently authored PIXI filter with token flags is an alternative if an extra module is unacceptable; it carries responsibility for rendering, synchronization and cleanup. Token Magic’s [GPLv3 license][tm-license] applies to its code; avoid copying it into the MIT port.

## Source and asset inventory

| Scope | Upstream files and evidence | Reuse recommendation |
| --- | --- | --- |
| Shared software | `ffg-star-wars-enhancements.js`, `scripts/controls_layer.js`, `scripts/util.js`, `module.json`, relevant keys in `lang/en.json` ([journal tool][lang-journal-tool], [datapads][lang-datapads], [hyperspace][lang-hyper], [hologram][lang-holo]); upstream registers English, French and Ukrainian in the [manifest][up-manifest]. | Extract the feature-specific behavior and strings; build new controls/paths/namespaces, without copying the all-feature bootstrap or its custom layer by default. Retain `Copyright 2021 wrycu` and the [upstream MIT license][up-license] for copied or substantially reused software. |
| Datapad software | `scripts/datapads.js`, `templates/datapads_bounty.html`, `styles/datapads.css`, `tests/datapads.test.js` and its optional [Quench registration][up-quench]. | Adapt the editable structure and styling, replace franchise-specific example data with neutral placeholders, and omit the old Quench runtime. The supplied CSS has a Sass-style `@function` block and fixed sizes; review the actual CSS rather than copying it unchanged. |
| Datapad artwork | [Stylesheet][up-datapad-css] references `artwork/datapad-template-700w.png` (700×1000), `datapad-large-template-2250w.png` (2250×2840), `datapad-template-wanted-700w.png` (700×909). The first and third have source-only Reddit links in the [artwork notes][up-artwork]; the large file is absent from those notes and [its addition][up-large-commit] provides no separate asset grant. `artwork/planet.png` is referenced only as the sample portrait; upstream attributes it to Daniel Maland, whose [source page][maland] links [CC BY 3.0][ccby]. | Use original CSS/SVG frames or verified local assets. A source link or a contributed binary by itself does not establish third-party reuse terms. Use a new portrait placeholder, or keep separate CC attribution, source, license and modification information for `planet.png` if retained. |
| Datapad fonts | `fonts/Temporarium.otf`: SIL International, [OFL 1.0][temporarium], with copyright/license preservation and reserved-name rules. `fonts/anakinmono.ttf`: opipik, [CC BY-SA 3.0][anakin]. `fonts/Aurek-Besh.woff2`: [Boba Fonts “freeware” listing][up-fonts]; the [included original guide][aurek-guide] asks distributors to keep the original ZIP intact, and does not establish terms for the standalone WOFF2 conversion. | Start with generic system fonts. If retaining cleared fonts, carry their notices and licenses separately from the MIT code; avoid the Aurek-Besh WOFF2 until its provenance/permission is established. |
| Hyperspace software and scenes | `scripts/hyperspace.js`, `templates/hyperspace_select.html`, and two entries in `packs/sceneideas.db`: [Enter][up-pack-enter] and [Exit][up-pack-exit], both 1920×1080, inactive, hidden from navigation, gridless, with token vision disabled and no tokens; each references `artwork/thumbnails/hyperspace-thumb.webp`. | Create two v14 world scenes using cleared media for parity. If later bundling a pack, make it in the target core format rather than assuming the upstream line-oriented `.db` imports as-is; Foundry [switched to LevelDB in V11][core-leveldb]. |
| Hyperspace media | `artwork/hyperspace-in.mp4` and `artwork/hyperspace-out.mp4`: measured from the pinned files at 6.0s and 6.625s respectively, both 1920×1080 H.264 with AAC audio tracks. `artwork/hyperspace.png` belongs to the optional [Ship (Hyperspace) scene][up-pack-ship]. The [artwork notes][up-artwork] link a shared [Drive folder][hyperspace-source] and the [wiki][wiki-hyper] credits General UwUtapau for the foundations; no explicit permission for the clips, their audio, the still or the thumbnail was verified. No `audio/` asset is separately referenced by the jump script. | Use locally supplied or purpose-made clips and generated thumbnails. Verify media playback with player clients; Foundry’s [media guide][core-media] describes supported formats. |
| Hologram assets | Only `scripts/hologram.js`, the token tool and its labels; the look comes from the selected token plus Token Magic filters. | Reuse MIT filter configuration as needed; no art, fonts or sample packs are required. |

## Port options

1. **Focused port, recommended.** Keep a local module with a unique ID and a `swade` system relationship, Foundry 14 as the development baseline, and a separate optional Token Magic FX recommendation. Use native journals, modern controls and the upstream scene-based jump model with cleared media. It preserves the established workflows while keeping FFG and Companion dependencies out of the port. The [v14 scene-control API][core-controls] shows the same `controls.tokens.tools` entry point for a GM tool.
2. **Focused port with a client-side overlay instead of transition scenes.** Play the enter/exit videos over the canvas, then switch to the destination. This sidesteps v14 scene background internals and eliminates the two scene imports. It changes the intermediate experience: the clips no longer are genuine scenes that GMs can substitute or decorate. It still needs multi-client synchronization, autoplay handling and cleared media. A native v14 fade is a useful simplified fallback if cinematic parity is optional.
3. **Full fork or manifest-only retarget.** Carries unrelated features, FFG-specific bootstrap, legacy packs, third-party dependencies and asset uncertainty. It offers no advantage for these three features.

## Acceptance checks for a future port

Run these in a disposable v14.370 / SWADE 6.0.4 world with a GM and at least one player. Repeat with the Companion active and inactive; verify the world’s enabled modules separately from what is installed.

| Feature | Pass conditions |
| --- | --- |
| Controls | The GM can reach all three tools; a player has no authoring controls. A missing or inactive Token Magic FX module leaves datapad and hyperspace available. No missing FFG setting/API calls or required FFG add-ons. |
| Datapad and Bounty | Creating each of the three choices opens one journal with one editable HTML page; cancel creates no documents. Edit and save body text, headings, table and portrait, then reopen and reload: the wrapper and intended style survive. Compare narrow and large windows, light/dark readability, and the Companion-on and Companion-off styles. An ordinary journal is unaffected; the player sees the new handout only through granted visibility or a deliberate core share. |
| Hyperspace | Verify the exact clip order for each mode on GM and player clients, including a custom scene/media selection. An unused leg can be blank. Missing/invalid scenes, inaccessible targets, slow or unsupported media, an autoplay rejection and a rapid second launch leave an operable canvas. Replay from the start; ensure no orphan overlays, timers or altered loading UI. Check that the destination is viewed, and that active-scene behavior on reconnect matches the chosen policy. |
| Holograms | Missing dependency and no selection produce a clear outcome without changing tokens. With Token Magic FX 0.8.4 active on 14.370, both clients see the glow, scanlines and pulsing outline/opacity. Toggle single and multiple tokens, including a mixed initial selection, using linked and unlinked SWADE tokens. Off removes exactly the port’s filters while preserving a separate preset. Verify after scene revisit and reload. |

**Still unverified:** actual multi-client behavior on the target build, including v14 media playback and scene access, journal editor markup retention with Companion CSS, and the exact hologram appearance under Token Magic FX 0.8.4. Asset provenance is unresolved where noted above. This is static research and a read-only installation audit; no campaign data was inspected.

[up-manifest]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/module.json#L34-L109
[up-license]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/LICENSE#L1-L13
[up-init]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/ffg-star-wars-enhancements.js#L28-L47
[up-root]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/ffg-star-wars-enhancements.js#L111-L129
[up-gm]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/ffg-star-wars-enhancements.js#L124-L129
[up-roll]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/ffg-star-wars-enhancements.js#L158-L183
[up-util]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/scripts/util.js#L1-L18
[up-datapad-tool]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/scripts/controls_layer.js#L49-L58
[up-datapads]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/scripts/datapads.js#L1-L63
[up-bounty]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/templates/datapads_bounty.html#L1-L64
[up-datapad-css]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/styles/datapads.css#L1-L162
[up-datapad-test]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/tests/datapads.test.js#L18-L53
[up-quench]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/tests/quench.js#L1-L10
[up-datapad-history]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/release-notes.md#L54-L76
[up-hyper-tool]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/scripts/controls_layer.js#L69-L78
[up-hyper-launcher]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/scripts/hyperspace.js#L10-L74
[up-hyper-template]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/templates/hyperspace_select.html#L1-L49
[up-hyper-run]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/scripts/hyperspace.js#L76-L142
[up-pack-enter]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/packs/sceneideas.db#L4
[up-pack-exit]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/packs/sceneideas.db#L7
[up-pack-ship]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/packs/sceneideas.db#L1
[up-holo-tool]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/scripts/controls_layer.js#L110-L123
[up-holo]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/scripts/hologram.js#L5-L102
[up-holo-history]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/release-notes.md#L133-L135
[lang-journal-tool]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/lang/en.json#L62-L63
[lang-datapads]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/lang/en.json#L124-L130
[lang-hyper]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/lang/en.json#L199-L210
[lang-holo]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/lang/en.json#L221-L222
[up-artwork]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/artwork/README.md#L5-L17
[up-large-commit]: https://github.com/wrycu/StarWarsFFG-Enhancements/commit/7233c99f0ccea1c9e2668fa3c62e36902f093102
[up-fonts]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/fonts/README.md#L42-L56
[temporarium]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/fonts/Temporarium-OFL.txt#L1-L74
[anakin]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/fonts/anakinmono-license.txt#L1-L4
[aurek-guide]: https://github.com/wrycu/StarWarsFFG-Enhancements/blob/f83b120851ff3d40df4e68f28e8803eb608a71a5/fonts/Aurek-Besh%20font%20guide%20Word97.doc
[wiki-datapad]: https://github.com/wrycu/StarWarsFFG-Enhancements/wiki/Home/066986bd9b4542a113268b694e58d25ccf2a4a61#bounty--datapad-creator
[wiki-hyper]: https://github.com/wrycu/StarWarsFFG-Enhancements/wiki/Home/066986bd9b4542a113268b694e58d25ccf2a4a61#hyperspace-transition
[maland]: https://www.deviantart.com/dmaland/art/469813943
[ccby]: https://creativecommons.org/licenses/by/3.0/
[hyperspace-source]: https://drive.google.com/drive/folders/1hH0NHC82FJcXMk4TgPmFpfRh5rlaC0QK
[tm-release]: https://github.com/Feu-Secret/Tokenmagic/releases/tag/0.8.4
[tm-manifest]: https://github.com/Feu-Secret/Tokenmagic/blob/0999bb9f2f4d4b5e41135913a67bc73a4fc2cc1d/tokenmagic/module.json#L1-L11
[tm-api]: https://github.com/Feu-Secret/Tokenmagic/blob/0999bb9f2f4d4b5e41135913a67bc73a4fc2cc1d/README.md#L314-L332
[tm-selected]: https://github.com/Feu-Secret/Tokenmagic/blob/0999bb9f2f4d4b5e41135913a67bc73a4fc2cc1d/tokenmagic/module/tokenmagic.js#L126-L138
[tm-delete]: https://github.com/Feu-Secret/Tokenmagic/blob/0999bb9f2f4d4b5e41135913a67bc73a4fc2cc1d/tokenmagic/module/tokenmagic.js#L427-L485
[tm-license]: https://github.com/Feu-Secret/Tokenmagic/blob/0999bb9f2f4d4b5e41135913a67bc73a4fc2cc1d/LICENSE#L1-L16
[core-manifest]: https://foundryvtt.com/article/module-development/#manifest
[core-dialog]: https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html#wait
[core-journal]: https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html
[core-share]: https://foundryvtt.com/api/v14/classes/foundry.documents.collections.Journal.html#show
[core-view]: https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html#view
[core-activate]: https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html#activate
[core-preload]: https://foundryvtt.com/api/v14/classes/foundry.documents.collections.Scenes.html#preload
[core-canvas]: https://foundryvtt.com/api/v14/functions/hookEvents.canvasReady.html
[core-background]: https://foundryvtt.com/api/v14/classes/foundry.canvas.groups.PrimaryCanvasGroup.html#backgroundsource
[core-transition]: https://foundryvtt.com/api/v14/classes/foundry.canvas.TransitionContainer.html#run
[core-transition-release]: https://foundryvtt.com/releases/14.356
[core-view-transition]: https://foundryvtt.com/api/v14/interfaces/foundry.documents.types.SceneViewOptions.html#transition
[core-controls]: https://foundryvtt.com/api/v14/functions/hookEvents.getSceneControlButtons.html
[core-leveldb]: https://foundryvtt.com/releases/11.299
[core-media]: https://foundryvtt.com/article/media/#video-assets
