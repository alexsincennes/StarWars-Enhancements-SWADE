import { MODULE_ID } from "./module-id.mjs";

const TEMPLATES = {
    [`${MODULE_ID}.datapad`]: `
        <div class="swe-datapad">
            <h2>Datapad log</h2>
            <p>Enter a message or field report here.</p>
        </div>`,
    [`${MODULE_ID}.large-datapad`]: `
        <div class="swe-datapad swe-datapad--large">
            <h2>Datapad dossier</h2>
            <p>Add briefing notes, images, or a mission outline here.</p>
        </div>`,
    [`${MODULE_ID}.bounty`]: `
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
};

export function prepareDatapadPage(page, data) {
    if (!Object.hasOwn(TEMPLATES, data.type)) return;

    // These are creation choices; store a core text page so it keeps Foundry's native editor and sharing workflow.
    const changes = {
        type: "text",
        system: new foundry.data.operators.ForcedReplacement({}),
    };
    if (!data.text?.content && !data.text?.markdown) {
        changes.text = {
            content: TEMPLATES[data.type].trim(),
            format: CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML,
        };
    }
    page.updateSource(changes);
}
