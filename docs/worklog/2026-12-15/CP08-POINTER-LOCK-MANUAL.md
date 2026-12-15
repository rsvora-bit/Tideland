# CP08 — manual Pointer Lock verification

## Why this remains manual

The automated host returned `WrongDocumentError` from `requestPointerLock()` on an isolated blank HTTP canvas even after a trusted native click. The result therefore does not establish a Tideland-specific defect. Do not retry by force-clicking, dispatching synthetic clicks, or weakening the Pointer Lock assertions. A real user-operated game session is required.

## Manual check for Roman

Use the development build in a normal visible Chrome session and an isolated browser profile/test world. Do not select or overwrite a real save slot.

1. Start a fresh temporary normal world and verify the canvas acquires pointer lock after the normal user gesture.
2. Press F3. Confirm the diagnostics panel opens, the pointer lock releases, and the game remains on the playing screen (no pause transition).
3. Use a mouse click on a visible F3 panel control. Confirm the control responds and does not fire, attack, or reacquire pointer lock.
4. Close with F3. Confirm the panel closes and canvas control resumes only after a deliberate user gesture.
5. Repeat in Testing Mode and Development Island, including F3 close/reopen after one pointer-lock cycle.
6. In the temporary test profile, compare save slots and graphics settings before/after; confirm no slot or persistent settings changed. Close the temporary profile without exporting its saves.

Record Chrome version, OS, input device, exact screen at each step, `document.pointerLockElement`, `input.locked`, visible pause state, and any console/page errors. Attach a short screen recording or screenshots only if an actual behavior fails.

Status: automated F1/F3/Shift+F3 UI smoke passes exist; native Pointer Lock acquisition and mouse interaction remain **unverified pending this manual check**. No assertion was bypassed.
