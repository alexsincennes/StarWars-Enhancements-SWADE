import { MODULE_ID } from "./module-id.mjs";

const SETTING = "hyperspaceCue";
const MODES = {
    quick: { label: "Quick Jump", legs: ["enterId", "exitId"] },
    enter: { label: "Enter Hyperspace", legs: ["enterId"] },
    exit: { label: "Exit Hyperspace", legs: ["exitId"] },
};
const BUNDLED_CLIPS = {
    enterId: new URL("../assets/upstream/artwork/hyperspace-in.mp4", import.meta.url).href,
    exitId: new URL("../assets/upstream/artwork/hyperspace-out.mp4", import.meta.url).href,
};
const PRELOAD_TIMEOUT_MS = 4000;
const CLIP_TIMEOUT_MS = 20_000;
const CUE_LIFETIME_MS = 40_000;

let launching = false;
let playback;

export function registerHyperspace() {
    game.settings.register(MODULE_ID, SETTING, {
        scope: "world",
        config: false,
        type: Object,
        default: {},
        onChange: (cue, _options, userId) => receiveCue(cue, userId),
    });
}

export async function openHyperspaceDialog() {
    if (!game.user.isGM) return;

    const modeOptions = Object.entries(MODES).map(([id, { label }]) =>
        `<option value="${id}">${label}</option>`,
    ).join("");
    const scenes = [...game.scenes].sort((first, second) => first.name.localeCompare(second.name));
    const escape = foundry.utils.escapeHTML;
    const sceneOptions = choices => choices.map(scene =>
        `<option value="${escape(scene.id)}">${escape(scene.name)}</option>`,
    ).join("");
    const { VideoHelper } = foundry.helpers.media;
    const clipOptions = sceneOptions(scenes.filter(scene =>
        VideoHelper.hasVideoExtension(scene.initialLevel?.background?.src),
    ));

    const choice = await foundry.applications.api.DialogV2.wait({
        window: { title: "Hyperspace transition", icon: "fa-solid fa-shuttle-space" },
        content: `
            <div class="form-group">
                <label for="swe-jump-mode">Jump mode</label>
                <select id="swe-jump-mode" name="mode">${modeOptions}</select>
            </div>
            <div class="form-group">
                <label for="swe-jump-enter">Entry clip</label>
                <select id="swe-jump-enter" name="enterId">
                    <option value="bundled">Bundled entry clip</option>
                    <option value="">Skip entry clip</option>${clipOptions}
                </select>
            </div>
            <div class="form-group">
                <label for="swe-jump-exit">Exit clip</label>
                <select id="swe-jump-exit" name="exitId">
                    <option value="bundled">Bundled exit clip</option>
                    <option value="">Skip exit clip</option>${clipOptions}
                </select>
            </div>
            <div class="form-group">
                <label for="swe-jump-destination">Destination</label>
                <select id="swe-jump-destination" name="targetId" required>
                    <option value="">Choose a scene</option>${sceneOptions(scenes)}
                </select>
            </div>
            <p class="hint">The jump starts from the current view. The bundled clips play over it, or you can choose a scene with a video background for either clip.</p>`,
        buttons: [
            {
                action: "jump",
                label: "Start jump",
                default: true,
                callback: (_event, button) => Object.fromEntries(new FormData(button.form)),
            },
            { action: "cancel", label: "Cancel" },
        ],
        render: (_event, dialog) => {
            const { mode, enterId, exitId } = dialog.element.querySelector("form").elements;
            const updateFields = () => {
                enterId.disabled = mode.value === "exit";
                exitId.disabled = mode.value === "enter";
            };
            mode.addEventListener("change", updateFields);
            updateFields();
        },
    });
    if (choice && typeof choice === "object") await launchHyperspace(choice);
}

export async function launchHyperspace(selection) {
    if (!game.user.isGM) return;
    if (!game.user.hasPermission("SETTINGS_MODIFY")) {
        ui.notifications.warn("Starting a hyperspace jump requires permission to modify world settings.");
        return;
    }
    if (launching || clipInProgress()) {
        ui.notifications.warn("A hyperspace jump is already in progress.");
        return;
    }
    if (!Object.hasOwn(MODES, selection.mode)) {
        ui.notifications.warn("Choose a hyperspace jump mode.");
        return;
    }

    const { targetId } = selection;
    if (!game.scenes.get(targetId)) {
        ui.notifications.warn("Choose an existing destination scene.");
        return;
    }
    const legs = MODES[selection.mode].legs.map(key => ({ key, choice: selection[key] ?? "bundled" }));
    const clips = legs.filter(({ choice }) => choice);
    const sceneIds = clips.filter(({ choice }) => choice !== "bundled").map(({ choice }) => choice);
    if (sceneIds.some(id => !game.scenes.get(id))) {
        ui.notifications.warn("Choose existing scenes for the hyperspace clips.");
        return;
    }
    if (sceneIds.includes(targetId)) {
        ui.notifications.warn("Choose a destination other than the clip scenes.");
        return;
    }
    if (sceneIds.some(id => game.scenes.get(id).tokenVision)) {
        ui.notifications.warn("Disable Token Vision on the clip scenes so players can see the video.");
    }

    launching = true;
    let lastCueId;
    try {
        const preloads = [...new Set([...sceneIds, targetId])].map(id => game.scenes.preload(id, { broadcast: true }));
        await untilAborted(Promise.allSettled(preloads), AbortSignal.timeout(PRELOAD_TIMEOUT_MS));

        if (clipInProgress()) {
            ui.notifications.warn("Another GM started a hyperspace jump.");
            return;
        }
        let skippedClip = false;
        for (const { key, choice } of clips) {
            if (lastCueId && game.settings.get(MODULE_ID, SETTING)?.id !== lastCueId) return;
            const cue = await publishCue("clip", choice === "bundled" ? { bundledClip: key } : { sceneId: choice });
            if (!cue) return;
            lastCueId = cue.id;
            if (!await receiveCue(cue, game.user.id)) skippedClip = true;
        }
        if (lastCueId && game.settings.get(MODULE_ID, SETTING)?.id !== lastCueId) return;

        const destination = game.scenes.get(targetId);
        if (!destination) throw new Error("The destination scene is no longer available.");
        const fallback = skippedClip || clips.length !== legs.length;
        if (skippedClip) ui.notifications.warn("A hyperspace clip could not play. Using Foundry’s scene transition.");
        await destination.activate({ pullUsers: true, viewOptions: viewOptions(fallback) });
        // An activation can be ignored by a client whose canvas is still loading a clip.
        // The arrival cue cancels that clip and lets those clients converge when their canvas is idle.
        if (!lastCueId || game.settings.get(MODULE_ID, SETTING)?.id === lastCueId) {
            await publishCue("arrival", { sceneId: targetId, fallback });
        }
    } catch (error) {
        console.error(`${MODULE_ID} | Hyperspace jump failed`, error);
        ui.notifications.warn("The hyperspace jump could not finish. Choose an available destination in the Scenes tab.");
        if (lastCueId && game.settings.get(MODULE_ID, SETTING)?.id === lastCueId) {
            await publishCue("arrival", { sceneId: game.scenes.active?.id ?? null }).catch(recoveryError => {
                console.error(`${MODULE_ID} | Could not return viewers to the active scene`, recoveryError);
            });
        }
    } finally {
        launching = false;
    }
}

function clipInProgress() {
    const cue = game.settings.get(MODULE_ID, SETTING);
    return cue?.phase === "clip" && cue.expiresAt > game.time.serverTime;
}

async function publishCue(phase, details) {
    const cue = {
        id: foundry.utils.randomID(),
        phase,
        ...details,
        expiresAt: game.time.serverTime + CUE_LIFETIME_MS,
    };
    await game.settings.set(MODULE_ID, SETTING, cue);
    if (game.settings.get(MODULE_ID, SETTING)?.id === cue.id) return cue;
}

function receiveCue(cue, userId) {
    if (!game.ready || !game.users.get(userId)?.isGM || !cue?.id) return false;
    if (cue.phase !== "clip" && cue.phase !== "arrival") return false;
    const remaining = Math.ceil(cue.expiresAt - game.time.serverTime);
    if (!Number.isFinite(remaining) || remaining <= 0) return false;
    if (cue.id === playback?.id) return playback.result;

    const previous = playback;
    previous?.controller.abort();
    const controller = new AbortController();
    // Clip playback has a deadline, but viewers who already received the arrival
    // should still catch up if their current canvas draw takes longer.
    const signal = cue.phase === "clip"
        ? AbortSignal.any([controller.signal, AbortSignal.timeout(Math.min(remaining, CUE_LIFETIME_MS))])
        : controller.signal;
    const result = Promise.resolve(previous?.result)
        .then(() => playCue(cue, signal))
        .catch(error => {
            console.warn(`${MODULE_ID} | Could not play hyperspace cue for ${cue.bundledClip ?? cue.sceneId}`, error);
            return false;
        });
    playback = { id: cue.id, controller, result };
    return result;
}

async function playCue(cue, signal) {
    if (signal.aborted || !canvas.initialized || game.settings.get("core", "noCanvas")) return false;
    const clip = cue.phase === "clip";
    if (clip && Object.hasOwn(BUNDLED_CLIPS, cue.bundledClip)) {
        return playBundledClip(BUNDLED_CLIPS[cue.bundledClip], signal);
    }
    while (!signal.aborted) {
        // Core's canvasReady fires before canvas.loading is cleared; Scene.view() needs an idle canvas.
        while (canvas.loading && !signal.aborted) await new Promise(resolve => setTimeout(resolve, 100));
        if (signal.aborted) return false;

        const scene = clip ? game.scenes.get(cue.sceneId) : game.scenes.active;
        if (!scene) return false;
        const options = viewOptions(!clip && cue.sceneId === scene.id && cue.fallback === true);
        if (clip && scene.initialLevel) options.level = scene.initialLevel.id;
        if (!canvas.ready || canvas.scene?.id !== scene.id || (options.level && options.level !== canvas.level?.id)) {
            await untilAborted(scene.view(options), signal);
        }
        if (signal.aborted) return false;
        if (!clip && game.scenes.active?.id !== scene.id) continue;
        if (!canvas.ready || canvas.scene?.id !== scene.id) return false;
        if (!clip) return true;

        const video = canvas.primary?.backgroundSource;
        return video instanceof HTMLVideoElement && playVideoOnce(video, signal);
    }
    return false;
}

function viewOptions(fallback) {
    return { transition: fallback ? { type: "wind" } : {} };
}

async function playBundledClip(src, signal) {
    const video = document.createElement("video");
    video.className = "swe-hyperspace-video";
    video.playsInline = true;
    video.preload = "auto";
    video.volume = game.settings.get("core", "globalAmbientVolume");
    video.setAttribute("aria-hidden", "true");
    video.addEventListener("playing", () => video.classList.add("swe-hyperspace-video--playing"), { once: true });
    video.src = src;
    document.body.append(video);
    try {
        return await playVideoOnce(video, signal, { retryMuted: true });
    } finally {
        video.remove();
        video.removeAttribute("src");
        video.load();
    }
}

async function playVideoOnce(video, cueSignal, { retryMuted = false } = {}) {
    const signal = AbortSignal.any([cueSignal, AbortSignal.timeout(CLIP_TIMEOUT_MS)]);
    const listeners = new AbortController();
    const originalLoop = video.loop;
    try {
        video.loop = false;
        video.currentTime = 0;
        const ended = new Promise(resolve => {
            const options = { once: true, signal: listeners.signal };
            video.addEventListener("ended", () => resolve(true), options);
            video.addEventListener("error", () => resolve(false), options);
        });
        const play = video.play().catch(error => {
            if (!retryMuted || signal.aborted || error.name !== "NotAllowedError") throw error;
            video.muted = true;
            return video.play();
        }).then(() => ended, () => false);
        return await untilAborted(Promise.race([ended, play]), signal);
    } finally {
        listeners.abort();
        video.loop = originalLoop;
        if (!video.ended) video.pause();
    }
}

async function untilAborted(operation, signal) {
    let cancel;
    const interrupted = new Promise(resolve => {
        cancel = () => resolve(false);
        if (signal.aborted) cancel();
        else signal.addEventListener("abort", cancel, { once: true });
    });
    try {
        return await Promise.race([interrupted, operation]);
    } finally {
        signal.removeEventListener("abort", cancel);
    }
}
