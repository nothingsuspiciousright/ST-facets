import { user_avatar } from '../../../personas.js';
import { name1, setUserName, isGenerating } from '../../../../script.js';
import { getContext } from '../../../extensions.js';
import { key, listFor, selectedId, resolve, validateImport, mergeLibrary, normalizeName, resolveName, nameTransition } from './facets-core.js';

const NS = 'solaFacets';
let variantField, variantCount, countTimer, countEpoch = 0, boundFacet = null;
let nameOwner=null, personaNameInput;
let root, editor, picker, status, title, nameInput, descInput, editId = null, editAvatar = '', editChat = '';
const ctx = () => getContext();
const avatar = () => user_avatar;
const chatId = () => ctx().getCurrentChatId();
const settings = () => {
    const s = ctx().extensionSettings;
    if (!s[NS]) s[NS] = { version: 1, personas: {} };
    if (!s[NS].personas || typeof s[NS].personas !== 'object') s[NS].personas = {};
    return s[NS];
};
const native = () => ctx().powerUserSettings;
const base = () => native().persona_descriptions?.[avatar()];
const validChat = () => chatId() !== undefined && chatId() !== null && chatId() !== '';
const available = () => !!avatar() && !!base();
const effective = () => resolve(settings(), validChat() ? ctx().chatMetadata : {}, avatar(), base()?.description);
const note = (message, kind = 'info') => {
    if (status) status.textContent = message;
    if (globalThis.toastr?.[kind]) globalThis.toastr[kind](message, 'Sola Facets');
};
function syncDescription() {
    // Keep the canonical descriptor AND native textarea intact. Only the runtime
    // field consumed by SillyTavern's native persona prompt is replaced.
    const state=effective();
    if (available()) native().persona_description = state.description;
    const a=avatar(), canonical=native().personas?.[a] || '';
    const knownAliases=listFor(settings(),a).map(f=>normalizeName(f.personaName)).filter(Boolean);
    const decision=nameTransition({facet:available()?state.facet:null,base:canonical,avatar:a,current:name1,previous:nameOwner,knownAliases});
    nameOwner=decision.owner;
    if(decision.next!==name1) setUserName(decision.next,{toastPersonaNameChange:false});
}
function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
}
function button(label, action, parent) {
    const b = el('button', 'menu_button sola-facets-button', label);
    b.type = 'button';
    b.addEventListener('click', action);
    parent.append(b);
    return b;
}
function choose(id) {
    if (isGenerating()) { render(); return note('Finish generation before switching variations.', 'warning'); }
    if (!available() || !validChat()) return note('Open a chat and select a persona first.', 'warning');
    if (id && !listFor(settings(), avatar()).some(f => f.id === id)) return;
    const m = ctx().chatMetadata;
    if (!m[NS] || typeof m[NS] !== 'object' || Array.isArray(m[NS])) m[NS] = {};
    if (id) m[NS][key(avatar())] = id;
    else delete m[NS][key(avatar())];
    ctx().saveMetadataDebounced();
    syncDescription();
    render();
}
function scheduleVisibleCount(description) {
    clearTimeout(countTimer);
    const epoch = ++countEpoch;
    if (!variantCount) return;
    variantCount.textContent = '…';
    countTimer = setTimeout(async () => {
        try {
            const count = description ? await ctx().getTokenCountAsync(description) : 0;
            if (epoch === countEpoch) variantCount.textContent = String(count);
        } catch {
            if (epoch === countEpoch) variantCount.textContent = '—';
        }
    }, 350);
}
function updateVisibleDescription(state) {
    const original = document.querySelector('#persona_description');
    if (!original || !variantField) return;
    const active = available() && !!state.facet;
    original.classList.toggle('sola-facets-native-hidden', active);
    variantField.hidden = !active;
    const expand = document.querySelector('[data-for="persona_description"]');
    if (expand) expand.classList.toggle('sola-facets-native-hidden', active);
    const nativeCount = document.querySelector('#persona_description_token_count');
    if (nativeCount) nativeCount.classList.toggle('sola-facets-native-hidden', active);
    if (variantCount) variantCount.hidden = !active;
    // Never dispatch a native input event with a facet's text.
    if (available() && original.value !== String(base()?.description ?? '')) original.value = String(base()?.description ?? '');
    if (!active) {
        const wasActive = boundFacet !== null;
        boundFacet = null;
        clearTimeout(countTimer); ++countEpoch;
        if (wasActive && nativeCount && available()) {
            const description = String(base()?.description ?? '');
            const epoch = countEpoch;
            Promise.resolve().then(() => description ? ctx().getTokenCountAsync(description) : 0).then(count => {
                if (epoch === countEpoch && !boundFacet && original.value === description) nativeCount.textContent = String(count);
            }).catch(() => {});
        }
        return;
    }
    const identity = JSON.stringify([avatar(), String(chatId()), state.facet.id]);
    if (variantField.value !== state.description || boundFacet !== identity) {
        variantField.value = state.description;
        variantField.scrollTop = 0;
    }
    boundFacet = identity;
    variantField.setAttribute('aria-label', 'Persona description — ' + state.facet.name);
    scheduleVisibleCount(state.description);
}
function saveVisibleDescription() {
    const state = effective();
    if (!state.facet || boundFacet !== JSON.stringify([avatar(), String(chatId()), state.facet.id])) {
        refresh();
        return;
    }
    if (state.facet.description === variantField.value) return;
    state.facet.description = variantField.value;
    syncDescription();
    ctx().saveSettingsDebounced();
    scheduleVisibleCount(variantField.value);
    if (editId === state.facet.id && editAvatar === avatar()) descInput.value = variantField.value;
}
function render() {
    if (!root) return;
    const a = avatar(), enabled = available();
    title.textContent = '✧ Sola Facets' + (enabled ? ' · ' + (native().personas?.[a] || ctx().name1) : '');
    const state = effective();
    updateVisibleDescription(state);
    picker.replaceChildren();
    picker.append(new Option('Original persona', ''));
    for (const f of listFor(settings(), a)) picker.append(new Option(f.name, f.id));
    if (state.missing) picker.append(new Option('⚠ Missing variation — original used', selectedId(ctx().chatMetadata, a)));
    picker.value = validChat() ? selectedId(ctx().chatMetadata, a) : '';
    picker.disabled = !enabled || !validChat();
    status.textContent = !enabled ? 'Select a named persona.' : !validChat() ? 'Open a chat to activate a variation.' : state.missing ? 'Variation missing. Original is used. Restore the backup or select another.' : state.facet ? 'Active in this chat: ' + state.facet.name + ' · Name: ' + resolveName(state.facet,native().personas?.[a] || name1) : 'Original description active in this chat.';
    root.querySelectorAll('[data-persona-action]').forEach(b => b.disabled = !enabled);
    if (editAvatar !== a || editChat !== String(chatId())) closeEditor();
}
function closeEditor() {
    if (editor) editor.hidden = true;
    editId = null; editAvatar = ''; editChat = '';
}
function openEditor(mode) {
    if (!available()) return;
    const active = effective().facet;
    if (mode === 'edit' && !active) return note('Select a variation to edit it.', 'warning');
    editAvatar = avatar(); editChat = String(chatId());
    editId = mode === 'edit' ? active.id : null;
    nameInput.value = mode === 'edit' ? active.name : mode === 'copy' ? (active?.name || 'Original') + ' — copy' : '';
    personaNameInput.value = mode === 'new' ? '' : normalizeName(active?.personaName);
    descInput.value = mode === 'new' ? '' : active?.description ?? base()?.description ?? '';
    editor.hidden = false;
    nameInput.focus();
}
function saveEditor() {
    if (isGenerating()) return note('Finish generation before changing variations.', 'warning');
    if (editAvatar !== avatar() || editChat !== String(chatId()) || !available()) return closeEditor();
    const name = nameInput.value.trim();
    if (!name) return note('Enter a variation name.', 'warning');
    const s = settings(), k = key(avatar()), rows = [...listFor(s, avatar())];
    const id = editId || ctx().uuidv4?.() || globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
    const f = { id, name, description: descInput.value, personaName: normalizeName(personaNameInput.value) };
    if (editId) {
        const i = rows.findIndex(v => v.id === editId);
        if (i < 0) return note('This variation no longer exists.', 'warning');
        rows[i] = f;
    } else rows.push(f);
    s.personas[k] = rows;
    ctx().saveSettingsDebounced();
    closeEditor();
    if (validChat()) choose(id); else render();
}
function removeActive() {
    if (isGenerating()) return note('Finish generation before deleting variations.', 'warning');
    const f = effective().facet;
    if (!f) return note('Select a variation to delete it.', 'warning');
    if (!confirm('Delete "' + f.name + '" from the library? Other chats using it will fall back to Original.')) return;
    const s = settings();
    s.personas[key(avatar())] = listFor(s, avatar()).filter(v => v.id !== f.id);
    ctx().saveSettingsDebounced();
    choose('');
}
function exportBackup() {
    const payload = { format: 'sola-facets', version: 2, personas: settings().personas };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = el('a');
    a.href = url; a.download = 'sola-facets-backup.json';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function importBackup(file) {
    try {
        if (isGenerating()) throw Error('Finish generation before importing variations.');
        if (file.size > 20 * 1024 * 1024) throw Error('Backup exceeds 20 MB.');
        const data = validateImport(JSON.parse(await file.text()));
        const s = settings();
        const merged = mergeLibrary(s.personas, data);
        s.personas = merged.personas;
        ctx().saveSettingsDebounced();
        syncDescription(); render();
        note('Imported ' + merged.added + ' variations; kept ' + merged.skipped + ' existing IDs.', 'success');
    } catch (e) { note(String(e.message || e), 'error'); }
}
async function countTokens() {
    const source = editor.hidden ? effective().description : descInput.value;
    try {
        const count = source ? await ctx().getTokenCountAsync(source) : 0;
        note('Description: ' + count + ' tokens (native tokenizer; macros not expanded).');
    } catch { note('Tokenizer unavailable. Try again after selecting a model.', 'warning'); }
}
function mount() {
    if (root?.isConnected) return;
    const anchor = document.querySelector('#persona_description');
    if (!anchor) return;
    root = el('section', 'sola-facets');
    title = el('div', 'sola-facets-title', '✧ Sola Facets');
    status = el('div', 'sola-facets-status');
    status.setAttribute('aria-live', 'polite');
    picker = el('select', 'sola-facets-picker text_pole');
    picker.setAttribute('aria-label', 'Active persona variation for this chat');
    picker.addEventListener('change', () => choose(picker.value));
    const actions = el('div', 'sola-facets-actions');
    for (const [label, fn] of [['+ New', () => openEditor('new')], ['Edit', () => openEditor('edit')], ['Duplicate', () => openEditor('copy')], ['Delete', removeActive]]) {
        button(label, fn, actions).dataset.personaAction = '1';
    }
    button('Tokens', countTokens, actions);
    button('Export', exportBackup, actions);
    const file = el('input');
    file.type = 'file'; file.accept = '.json,application/json'; file.hidden = true;
    file.addEventListener('change', async () => { const f = file.files?.[0]; if (f) await importBackup(f); file.value = ''; });
    button('Import', () => file.click(), actions);
    editor = el('div', 'sola-facets-editor'); editor.hidden = true;
    nameInput = el('input', 'text_pole'); nameInput.placeholder = 'Variation name'; nameInput.setAttribute('aria-label', 'Variation name');
    const overrideLabel=el('label','sola-facets-name-label','Persona Name Override (optional)');
    personaNameInput=el('input','text_pole');
    personaNameInput.type='text';personaNameInput.id='sola_facets_persona_name';personaNameInput.placeholder='Leave empty to use original name';
    overrideLabel.htmlFor=personaNameInput.id;
    const overrideHint=el('div','sola-facets-status','Used in new messages and user macros. The avatar and original persona name stay the same.');
    descInput = el('textarea', 'text_pole'); descInput.rows = 7; descInput.placeholder = 'Independent persona description'; descInput.setAttribute('aria-label', 'Variation description');
    const edits = el('div', 'sola-facets-actions');
    button('Save', saveEditor, edits); button('Cancel', closeEditor, edits);
    editor.append(nameInput, overrideLabel, personaNameInput, overrideHint, descInput, edits);
    root.append(title, picker, status, actions, file, editor);
    anchor.insertAdjacentElement('afterend', root);
    variantField = el('textarea', anchor.className + ' sola-facets-visible-description');
    variantField.id = 'sola_facets_description';
    variantField.rows = anchor.rows || 8;
    variantField.setAttribute('autocomplete', 'off');
    variantField.setAttribute('data-macros', '');
    variantField.hidden = true;
    variantField.addEventListener('input', saveVisibleDescription);
    anchor.insertAdjacentElement('afterend', variantField);
    const nativeCount = document.querySelector('#persona_description_token_count');
    if (nativeCount) {
        variantCount = el('span', 'sola-facets-visible-count', '…');
        variantCount.hidden = true;
        nativeCount.insertAdjacentElement('afterend', variantCount);
    }
    render();
}
function refresh() { syncDescription(); mount(); render(); }
function init() {
    const c = ctx(), events = c.eventTypes;
    if (!events.GENERATION_AFTER_COMMANDS || !events.CHAT_CHANGED || !events.PERSONA_CHANGED) {
        console.error('[Sola Facets] Required SillyTavern events unavailable. No changes made.');
        return;
    }
    for (const event of [events.CHAT_CHANGED, events.PERSONA_CHANGED, events.PERSONA_UPDATED, events.PERSONA_RENAMED, events.PERSONA_DELETED, events.CHAT_LOADED, events.APP_READY].filter(Boolean)) {
        c.eventSource.on(event, refresh);
    }
    // After slash commands, before native prompt assembly, including dry runs.
    c.eventSource.on(events.GENERATION_AFTER_COMMANDS, () => {
        syncDescription();
        if (variantField) updateVisibleDescription(effective());
    });
    refresh();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true }); else init();
