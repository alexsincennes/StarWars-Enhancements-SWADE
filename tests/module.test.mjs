import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

test("the manifest loads the module and adds only GM tools in a SWADE world", async () => {
    const root = new URL("../", import.meta.url);
    const manifest = JSON.parse(await readFile(new URL("module.json", root), "utf8"));
    for (const { src } of manifest.styles) await access(new URL(src, root));
    assert.ok(manifest.relationships.systems.some(system => system.id === "swade"));
    assert.ok(
        manifest.relationships.requires?.some(module => module.id === "tokenmagic" && module.type === "module"),
        "Foundry should install and enable Token Magic FX as a required module",
    );
    const english = manifest.languages?.find(language => language.lang === "en");
    assert.ok(english, "The page type labels are available in Foundry's Create Page dialog");
    const translation = JSON.parse(await readFile(new URL(english.path, root), "utf8"));
    const pageTypes = Object.keys(manifest.documentTypes?.JournalEntryPage ?? {});
    const labels = translation.TYPES?.JournalEntryPage?.[manifest.id];
    assert.deepEqual(pageTypes.map(type => labels?.[type]).sort(), ["Bounty", "Datapad", "Large Datapad"]);

    const initializers = new Map();
    const hooks = new Map();
    const settings = new Map();
    Object.assign(globalThis, {
        Hooks: {
            once: (event, callback) => initializers.set(event, callback),
            on: (event, callback) => hooks.set(event, callback),
        },
        game: {
            system: { id: "swade" },
            settings: { register: (namespace, key, config) => settings.set(`${namespace}.${key}`, config) },
            user: { isGM: true },
        },
    });
    for (const entryPoint of manifest.esmodules) await import(new URL(entryPoint, root));
    initializers.get("init")();
    assert.equal(settings.get(`${manifest.id}.hyperspaceCue`).scope, "world");
    assert.equal(typeof hooks.get("preCreateJournalEntryPage"), "function");

    const controls = { tokens: { tools: { select: { order: 1 } } } };
    const addTools = hooks.get("getSceneControlButtons");
    game.user.isGM = false;
    addTools(controls);
    assert.deepEqual(Object.keys(controls.tokens.tools), ["select"]);

    game.user.isGM = true;
    addTools(controls);
    const tools = Object.values(controls.tokens.tools).filter(tool => tool.button);
    assert.deepEqual(tools.map(tool => tool.title), ["Hyperspace transition", "Toggle token hologram"]);
    assert.ok(tools.every(tool => typeof tool.onChange === "function"));
    assert.equal(controls.tokens.tools.select.order, 1);

    hooks.clear();
    settings.clear();
    game.system.id = "other-system";
    initializers.get("init")();
    assert.equal(hooks.size, 0);
    assert.equal(settings.size, 0);
});
