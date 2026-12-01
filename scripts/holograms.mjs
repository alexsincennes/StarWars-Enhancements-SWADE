import { MODULE_ID } from "./module-id.mjs";

const FILTER_ID = `${MODULE_ID}.hologram`;
const FILTERS = [
    {
        filterType: "outline",
        filterId: FILTER_ID,
        padding: 10,
        color: 0x00ccff,
        thickness: 1,
        quality: 5,
        zOrder: 9,
        animated: {
            thickness: {
                active: true,
                loopDuration: 3000,
                animType: "syncCosOscillation",
                val1: 0,
                val2: 4,
            },
        },
    },
    {
        filterType: "glow",
        filterId: FILTER_ID,
        distance: 15,
        outerStrength: 3,
        innerStrength: 0,
        color: 0x00aaff,
        quality: 0.5,
        knockout: false,
        zOrder: 10,
    },
    {
        filterType: "crt",
        filterId: FILTER_ID,
        curvature: 0,
        lineWidth: 1.5,
        lineContrast: 0.5,
        verticalLine: false,
        noise: 0.05,
        noiseSize: 1,
        vignetting: 0,
        zOrder: 20,
        animated: {
            seed: {
                active: true,
                animType: "randomNumber",
                val1: 0,
                val2: 1,
            },
        },
    },
    {
        filterType: "adjustment",
        filterId: FILTER_ID,
        saturation: 1,
        brightness: 1.2,
        contrast: 1.5,
        gamma: 1,
        red: 0,
        green: 0.5,
        blue: 3,
        alpha: 1,
        zOrder: 30,
        animated: {
            alpha: {
                active: true,
                loopDuration: 800,
                animType: "syncCosOscillation",
                val1: 0.55,
                val2: 0.75,
            },
        },
    },
];

let toggling = false;

export async function toggleHolograms() {
    if (!game.user.isGM || toggling) return;

    const api = globalThis.TokenMagic;
    if (!game.modules.get("tokenmagic")?.active
        || typeof api?.hasFilterId !== "function"
        || typeof api.addUpdateFilters !== "function"
        || typeof api.deleteFilters !== "function") {
        ui.notifications.warn("Install and enable Token Magic FX to use token holograms.");
        return;
    }

    const tokens = canvas.tokens?.controlled ?? [];
    if (!tokens.length) {
        ui.notifications.warn("Select at least one token to toggle its hologram.");
        return;
    }

    toggling = true;
    let failures = 0;
    try {
        const selection = tokens.map(token => ({ token, wasHologram: api.hasFilterId(token, FILTER_ID) }));
        for (const { token, wasHologram } of selection) {
            try {
                if (wasHologram) await api.deleteFilters(token, FILTER_ID);
                else await api.addUpdateFilters(token, structuredClone(FILTERS));
            } catch (error) {
                failures++;
                console.error(`${MODULE_ID} | Could not toggle the hologram for token ${token.id}`, error);
            }
        }
    } finally {
        toggling = false;
    }
    if (failures) ui.notifications.warn(`Could not toggle holograms on ${failures} selected token(s).`);
}
