import assert from "node:assert/strict";
import test from "node:test";

import { toggleHolograms } from "../scripts/holograms.mjs";

function tokenWorld({ active = true, tokens = [], isGM = true } = {}) {
    const warnings = [];
    Object.assign(globalThis, {
        game: { user: { isGM }, modules: new Map([["tokenmagic", { active }]]) },
        canvas: { tokens: { controlled: tokens } },
        ui: { notifications: { warn: message => warnings.push(message) } },
        TokenMagic: {
            hasFilterId: (token, id) => token.filters.some(filter => filter.filterId === id),
            addUpdateFilters: async (token, filters) => token.filters.push(...filters),
            deleteFilters: async (token, id) => {
                token.filters = id ? token.filters.filter(filter => filter.filterId !== id) : [];
            },
        },
    });
    return warnings;
}

test("a mixed selection toggles each token and preserves filters from other features", async () => {
    const unrelated = { filterId: "glow-preset", filterType: "glow" };
    const first = { filters: [unrelated] };
    const second = { filters: [] };
    tokenWorld({ tokens: [first] });
    await toggleHolograms();
    canvas.tokens.controlled = [first, second];
    await toggleHolograms();
    assert.deepEqual(first.filters, [unrelated]);
    assert.deepEqual(second.filters.map(filter => filter.filterType), ["outline", "glow", "crt", "adjustment"]);
    assert.ok(second.filters.every(filter => filter.animated !== undefined || filter.filterType === "glow"));
});

test("partially applied holograms can be removed without deleting other filters", async () => {
    const unrelated = { filterId: "another-module", filterType: "adjustment" };
    const token = { filters: [unrelated] };
    tokenWorld({ tokens: [token] });
    await toggleHolograms();
    token.filters = [unrelated, token.filters.find(filter => filter.filterType === "crt")];
    await toggleHolograms();
    assert.deepEqual(token.filters, [unrelated]);
});

test("an inactive dependency leaves selected tokens unchanged and tells the GM what is needed", async () => {
    const token = { filters: [] };
    const warnings = tokenWorld({ active: false, tokens: [token] });
    await toggleHolograms();
    assert.deepEqual(token.filters, []);
    assert.match(warnings[0], /Token Magic FX/);
});

test("no selection prompts the GM to select a token", async () => {
    const warnings = tokenWorld();
    await toggleHolograms();
    assert.match(warnings[0], /select.*token/i);
});

test("each token's toggle direction is determined before any updates begin", async () => {
    const first = { filters: [] };
    const second = { filters: [] };
    tokenWorld({ tokens: [second] });
    await toggleHolograms();

    const originalAdd = TokenMagic.addUpdateFilters;
    TokenMagic.addUpdateFilters = async (token, filters) => {
        if (token === first) second.filters = [];
        await originalAdd(token, filters);
    };
    canvas.tokens.controlled = [first, second];
    await toggleHolograms();
    assert.equal(first.filters.length, 4);
    assert.deepEqual(second.filters, []);
});
