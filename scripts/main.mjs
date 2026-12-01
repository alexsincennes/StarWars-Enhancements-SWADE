import { openDatapadDialog } from "./datapads.mjs";
import { toggleHolograms } from "./holograms.mjs";
import { openHyperspaceDialog, registerHyperspace } from "./hyperspace.mjs";
import { MODULE_ID } from "./module-id.mjs";

Hooks.once("init", () => {
    if (game.system.id !== "swade") return;
    registerHyperspace();
    Hooks.on("getSceneControlButtons", addTools);
});

function addTools(controls) {
    const tools = controls.tokens?.tools;
    if (!game.user.isGM || !tools) return;

    let order = Math.max(0, ...Object.values(tools).map(tool => tool.order));
    for (const [id, title, icon, action] of [
        ["datapad", "New datapad journal", "fa-solid fa-tablet-screen-button", openDatapadDialog],
        ["hyperspace", "Hyperspace transition", "fa-solid fa-shuttle-space", openHyperspaceDialog],
        ["hologram", "Toggle token hologram", "fa-solid fa-satellite-dish", toggleHolograms],
    ]) {
        const name = `${MODULE_ID}-${id}`;
        tools[name] = {
            name,
            title,
            icon,
            order: ++order,
            button: true,
            onChange: () => action().catch(error => {
                console.error(`${MODULE_ID} | ${title} failed`, error);
                ui.notifications.error(`${title} failed. See the browser console for details.`);
            }),
        };
    }
}
