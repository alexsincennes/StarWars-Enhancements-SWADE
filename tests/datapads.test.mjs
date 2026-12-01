import assert from "node:assert/strict";
import test from "node:test";

import { openDatapadDialog } from "../scripts/datapads.mjs";

function journalWorld(t, { isGM = true, choice } = {}) {
    const created = [];
    const rendered = [];
    const entry = { sheet: { render: options => rendered.push(options) } };
    t.mock.method(globalThis, "fetch", () => assert.fail("Journal templates should be available offline"));
    Object.assign(globalThis, {
        game: { user: { isGM } },
        CONST: {
            DOCUMENT_OWNERSHIP_LEVELS: { NONE: 0 },
            JOURNAL_ENTRY_PAGE_FORMATS: { HTML: 1 },
        },
        foundry: {
            applications: { api: { DialogV2: {
                wait: ({ buttons }) => choice && buttons.find(button => button.action === "create").callback(
                    null,
                    { form: { elements: {
                        template: { value: choice.template },
                        title: { value: choice.title ?? "" },
                    } } },
                ),
            } } },
            documents: { JournalEntry: { implementation: {
                create: async data => {
                    created.push(data);
                    return entry;
                },
            } } },
        },
    });
    return { created, rendered };
}

test("each choice creates and opens a private, editable journal with the intended template", async t => {
    for (const [template, name, wrapper] of [
        ["datapad", "Datapad", "swe-datapad"],
        ["large", "Large datapad", "swe-datapad--large"],
        ["bounty", "Bounty", "swe-datapad--bounty"],
    ]) {
        await t.test(template, async t => {
            const { created, rendered } = journalWorld(t, { choice: { template } });
            await openDatapadDialog();
            assert.equal(created.length, 1);
            const [journal] = created;
            assert.equal(journal.name, name);
            assert.equal(journal.ownership.default, 0);
            assert.equal(journal.pages.length, 1);
            const [page] = journal.pages;
            assert.equal(page.type, "text");
            assert.equal(page.text.format, 1);
            assert.match(page.text.content, new RegExp(`\\b${wrapper}\\b`));
            if (template === "bounty") {
                assert.match(page.text.content, /<table>/);
                assert.match(page.text.content, /<img [^>]*src="[^"]*assets\/upstream\/artwork\/planet\.png"/);
            }
            assert.deepEqual(rendered, [{ force: true }]);
        });
    }
});

test("cancelling the dialog creates no journal", async t => {
    const { created } = journalWorld(t);
    await openDatapadDialog();
    assert.deepEqual(created, []);
});

test("a non-GM cannot create a handout through the dialog entry point", async t => {
    const { created } = journalWorld(t, { isGM: false, choice: { template: "bounty" } });
    await openDatapadDialog();
    assert.deepEqual(created, []);
});

test("a user-supplied title is used as the document name without being embedded in the HTML", async t => {
    const title = "Signal <3";
    const { created } = journalWorld(t, { choice: { template: "datapad", title: ` ${title} ` } });
    await openDatapadDialog();
    assert.equal(created[0].name, title);
    assert.ok(!created[0].pages[0].text.content.includes(title));
});
