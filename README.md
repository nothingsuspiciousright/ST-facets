# ✧ Sola Facets
**One soul, a thousand incarnations.**

Persona variations for SillyTavern. Keep one avatar and name, with independent descriptions selected per chat.

## Install
Extensions → Install extension → `https://github.com/nothingsuspiciousright/ST-facets` → reload.
Open Persona Management, select your persona and look below the native description.

- **New:** create a separate description. Save activates it in the open chat.
- **Duplicate:** copy the active variation or original.
- **Edit/Delete:** modify the selected variation. Deleting it affects all chats that reference it.
- **Original persona:** restores the native description in the current chat.
- **Tokens:** count the displayed description using ST's tokenizer, before macro expansion.
- **Export/Import:** save and merge the variation library. Existing IDs are not overwritten. Chat selections live in chat metadata and are preserved by native chat backups.

## Design
The library is stored in account extension settings and keyed by the persona avatar file ID. Each chat stores its own selection per avatar in metadata. Chat A may select one facet, chat B another; if none is set, use Original. Native persona locks are unchanged: use the native chat persona lock if you want the avatar to be automatically selected on return.

Facets changes only the effective runtime persona description. It never writes into the canonical persona descriptor or adds a second prompt injection. An active facet is displayed and directly editable in an isolated textarea at the native Persona Description position; its token counter reflects the active text. Original restores the native editor. The native maximize button is hidden for facets; use Edit for the dedicated editor. Native prompt placement, role, depth and lorebook remain shared across variants. The runtime description is re-resolved on persona/chat changes and before native generation after slash commands. If an ID is missing, the UI warns and the original is used. The runtime field may appear in the native settings snapshot; the canonical descriptor is not replaced. Select Original before disabling or uninstalling; reselect your persona if necessary.

No LLM requests, no external services, no core modifications. Token counting uses the native tokenizer. Do not switch variations during an in-flight generation. Changing a description does not rewrite past messages, lorebooks or Chronicle memory. Separate chats are recommended for distinct continuities. No direct Chronicle integration in 0.1.0.

## Status
Initial release; core data tests passed in a synthetic environment. The integration is based on inspected release/staging SillyTavern source, but has not yet been tested in a live SillyTavern browser session. Report compatibility issues with ST version and console errors.

## Smoke test
1. Choose a persona and save two variations containing unique markers.
2. Select the first in chat A, second in chat B, and return to A.
3. Inspect native prompt itemization; only the selected description should appear in the native persona position.
4. Reload ST and repeat. Select Original and verify the original description.
5. Export and reimport; no existing records should be overwritten.
6. Edit the visible description of an active facet, switch to Original and verify it is unchanged, then return to the facet and check that the edit persists after reload.
