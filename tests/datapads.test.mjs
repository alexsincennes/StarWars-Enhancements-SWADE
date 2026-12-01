import assert from "node:assert/strict";
import test from "node:test";
import * as datapads from "../scripts/datapads.mjs";

class ForcedReplacement {
    constructor(value) {
        this.value = value;
    }
}

function createPage(data) {
    const stored = { ...structuredClone(data) };
    globalThis.CONST = { JOURNAL_ENTRY_PAGE_FORMATS: { HTML: 1, MARKDOWN: 2 } };
    globalThis.foundry = { data: { operators: { ForcedReplacement } } };
    const page = {
        updateSource(changes) {
            assert.ok(changes.system instanceof ForcedReplacement, "Foundry requires system replacement when changing type");
            Object.assign(stored, changes, { system: changes.system.value });
        },
    };
    assert.equal(typeof datapads.prepareDatapadPage, "function");
    datapads.prepareDatapadPage(page, data);
    return stored;
}

test("each Create Page template becomes an editable text page with the selected template and page name", async t => {
    for (const [template, wrapper] of [
        ["datapad", /^<div class="swe-datapad">/],
        ["large-datapad", /^<div class="swe-datapad swe-datapad--large">/],
        ["bounty", /^<div class="swe-datapad swe-datapad--bounty">/],
    ]) {
        await t.test(template, () => {
            const name = "Signal <3";
            const page = createPage({
                type: `star-wars-enhancements-swade.${template}`,
                name,
                sort: 100000,
                category: "existingCategory",
            });
            assert.equal(page.type, "text");
            assert.equal(page.name, name);
            assert.equal(page.sort, 100000);
            assert.equal(page.category, "existingCategory");
            assert.equal(page.ownership, undefined, "Page uses native inheritance from the current journal");
            assert.equal(page.text.format, 1);
            assert.match(page.text.content, wrapper);
            assert.ok(!page.text.content.includes(name));
            if (template === "bounty") {
                assert.match(page.text.content, /<table>/);
                assert.match(page.text.content, /<img [^>]*src="[^"]*assets\/upstream\/artwork\/planet\.png"/);
            }
        });
    }
});

test("ordinary text pages and other modules' page types are left alone", () => {
    for (const type of ["text", "image", "other-module.headquarters"]) {
        const data = { type, name: "Report", text: { content: "<p>Existing content</p>", format: 1 } };
        assert.deepEqual(createPage(data), data);
    }
});

test("a datapad created with supplied text preserves that text and its format", () => {
    const text = { markdown: "# Edited briefing", format: 2 };
    const page = createPage({ type: "star-wars-enhancements-swade.datapad", text });
    assert.equal(page.type, "text");
    assert.deepEqual(page.text, text);
});
