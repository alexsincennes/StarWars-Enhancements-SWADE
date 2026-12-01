import { MODULE_ID } from "./module-id.mjs";

const TEMPLATES = {
    datapad: {
        name: "Datapad",
        content: `
            <div class="swe-datapad">
                <h2>Datapad log</h2>
                <p>Enter a message or field report here.</p>
            </div>`,
    },
    large: {
        name: "Large datapad",
        content: `
            <div class="swe-datapad swe-datapad--large">
                <h2>Datapad dossier</h2>
                <p>Add briefing notes, images, or a mission outline here.</p>
            </div>`,
    },
    bounty: {
        name: "Bounty",
        content: `
            <div class="swe-datapad swe-datapad--bounty">
                <h2>Wanted</h2>
                <div class="swe-datapad__record">
                    <figure>
                        <img src="modules/${MODULE_ID}/assets/upstream/artwork/planet.png" alt="Placeholder planet image">
                        <figcaption>Subject image</figcaption>
                    </figure>
                    <div>
                        <h3>Subject name</h3>
                        <p>Add a description or identifying details.</p>
                        <table>
                            <tbody>
                                <tr><th>Reward</th><td>Amount and currency</td></tr>
                                <tr><th>Last seen</th><td>Location or system</td></tr>
                                <tr><th>Terms</th><td>Conditions of the bounty</td></tr>
                                <tr><th>Contact</th><td>Who issued the bounty</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>`,
    },
};

export async function openDatapadDialog() {
    if (!game.user.isGM) return;

    const options = Object.entries(TEMPLATES).map(([id, template]) =>
        `<option value="${id}">${template.name}</option>`,
    ).join("");
    const choice = await foundry.applications.api.DialogV2.wait({
        window: { title: "New datapad journal", icon: "fa-solid fa-tablet-screen-button" },
        content: `
            <div class="form-group">
                <label for="swe-datapad-template">Template</label>
                <select id="swe-datapad-template" name="template">${options}</select>
            </div>
            <div class="form-group">
                <label for="swe-datapad-title">Title</label>
                <input id="swe-datapad-title" name="title" type="text" placeholder="Optional">
            </div>`,
        buttons: [
            {
                action: "create",
                label: "Create journal",
                default: true,
                callback: (_event, button) => ({
                    template: button.form.elements.template.value,
                    title: button.form.elements.title.value,
                }),
            },
            { action: "cancel", label: "Cancel" },
        ],
    });
    if (!choice || !Object.hasOwn(TEMPLATES, choice.template)) return;

    const template = TEMPLATES[choice.template];
    const name = choice.title.trim() || template.name;
    const entry = await foundry.documents.JournalEntry.implementation.create({
        name,
        ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE },
        pages: [{
            name,
            type: "text",
            title: { show: false },
            text: {
                content: template.content.trim(),
                format: CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML,
            },
        }],
    });
    entry?.sheet?.render({ force: true });
}
