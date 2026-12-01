import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

import { launchHyperspace, registerHyperspace } from "../scripts/hyperspace.mjs";

function sceneWorld({ playback = "normal" } = {}) {
    const events = [];
    const warnings = [];
    const videos = new Map();
    let setting;
    let latest = {};
    let startedPlayback;
    const playing = new Promise(resolve => { startedPlayback = resolve; });

    class SceneVideo extends EventTarget {
        loop = true;
        currentTime = 5;
        ended = false;
        paused = false;

        constructor(id) {
            super();
            this.id = id;
        }

        async play() {
            events.push(["play", this.id, this.currentTime, this.loop]);
            startedPlayback();
            if (playback === "blocked") throw new Error("Autoplay denied");
            if (playback === "stalled") return new Promise(() => {});
            queueMicrotask(() => {
                this.ended = true;
                this.dispatchEvent(new Event("ended"));
            });
        }

        pause() {
            this.paused = true;
        }
    }

    const scenes = new Map();
    for (const id of ["enter-scene", "exit-scene", "destination"]) {
        const video = id === "destination" ? null : new SceneVideo(id);
        if (video) videos.set(id, video);
        scenes.set(id, {
            id,
            async view(options) {
                assert.ok(!canvas.loading, "Foundry refuses to view scenes while loading");
                events.push(["view", id, options.transition.type]);
                canvas.scene = this;
                canvas.primary.backgroundSource = video;
                return this;
            },
            async activate(options) {
                events.push(["activate", id, options.viewOptions.transition.type]);
                scenes.active = this;
            },
        });
    }
    scenes.preload = async (id, options) => events.push(["preload", id, options.broadcast]);

    Object.assign(globalThis, {
        HTMLVideoElement: SceneVideo,
        canvas: { initialized: true, ready: true, loading: false, scene: null, primary: {} },
        ui: { notifications: { warn: message => warnings.push(message) } },
        foundry: { utils: { randomID: randomUUID } },
        game: {
            ready: true,
            user: { id: "gm", isGM: true, hasPermission: () => true },
            users: new Map([["gm", { isGM: true }], ["player", { isGM: false }]]),
            time: { get serverTime() { return Date.now(); } },
            scenes,
            settings: {
                register: (_namespace, _key, config) => { setting = config; },
                get: (namespace, key) => namespace === "core" && key === "noCanvas" ? false : latest,
                set: async (_namespace, _key, cue) => {
                    latest = cue;
                    setting.onChange(cue, {}, "gm");
                    return cue;
                },
            },
        },
    });
    registerHyperspace();

    return {
        events,
        warnings,
        playing,
        videos,
        receive(phase, sceneId, sender = "gm") {
            return setting.onChange({ id: randomUUID(), phase, sceneId, expiresAt: Date.now() + 1000 }, {}, sender);
        },
    };
}

test("the three jump modes play only their selected clips, in order, then activate the destination", async t => {
    for (const [mode, expected] of [
        ["quick", ["enter-scene", "exit-scene"]],
        ["enter", ["enter-scene"]],
        ["exit", ["exit-scene"]],
    ]) {
        await t.test(mode, async () => {
            const { events } = sceneWorld();
            await launchHyperspace({
                mode,
                enterId: mode === "exit" ? "unused-invalid-entry" : "enter-scene",
                exitId: mode === "enter" ? "" : "exit-scene",
                targetId: "destination",
            });
            assert.deepEqual(events.filter(([type]) => type === "preload"),
                [...expected, "destination"].map(id => ["preload", id, true]));
            assert.deepEqual(events.filter(([type]) => type === "play"),
                expected.map(id => ["play", id, 0, false]));
            assert.deepEqual(events.filter(([type]) => type === "activate"), [
                ["activate", "destination", undefined],
            ]);
            assert.equal(canvas.scene.id, "destination");
        });
    }
});

test("an invalid destination rejects the jump before preloading or switching", async () => {
    const { warnings, events } = sceneWorld();
    await launchHyperspace({ mode: "enter", enterId: "enter-scene", targetId: "deleted-scene" });
    assert.deepEqual(events, []);
    assert.match(warnings[0], /destination/i);
});

test("a jump with no clip scenes still activates the destination with the native transition", async () => {
    const { events } = sceneWorld();
    await launchHyperspace({ mode: "quick", enterId: "", exitId: "", targetId: "destination" });
    assert.deepEqual(events.filter(([type]) => type === "play"), []);
    assert.deepEqual(events.filter(([type]) => type === "activate"), [["activate", "destination", "wind"]]);
});

test("an autoplay refusal restores the video and uses the native transition to arrive", async () => {
    const { events, videos } = sceneWorld({ playback: "blocked" });
    await launchHyperspace({ mode: "enter", enterId: "enter-scene", targetId: "destination" });
    assert.equal(videos.get("enter-scene").loop, true);
    assert.equal(videos.get("enter-scene").paused, true);
    assert.deepEqual(events.filter(([type]) => type === "activate"), [["activate", "destination", "wind"]]);
});

test("a stuck client clip is cancelled by arrival, which waits for the canvas to finish loading", async () => {
    const { receive, events, playing, videos } = sceneWorld({ playback: "stalled" });
    const leg = receive("clip", "enter-scene");
    await playing;
    canvas.loading = true;
    const arrival = receive("arrival", "destination");
    assert.ok(!events.some(([type, id]) => type === "view" && id === "destination"));
    canvas.loading = false;
    await Promise.all([leg, arrival]);
    assert.equal(videos.get("enter-scene").loop, true);
    assert.equal(videos.get("enter-scene").paused, true);
    assert.equal(canvas.scene.id, "destination");
});

test("a cue from a player does not move the canvas", async () => {
    const { receive, events } = sceneWorld();
    await receive("clip", "enter-scene", "player");
    assert.deepEqual(events, []);
});
