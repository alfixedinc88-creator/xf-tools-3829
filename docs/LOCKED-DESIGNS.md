# Locked designs (owner: "working perfect, don't change it anymore")

A locked design stays exactly as it is at its commit. Don't change how it
works or looks unless the owner asks for that change in words. If a change
elsewhere has to touch it, say so plainly in the PR and to the owner first.

## How the owner saves / restores one

- Every app page has a small **🔒** button (bottom right) — **Owner only**
  (the server checks the account is an Owner). It opens **Save this design**:
  pick the tab (the open one is already picked, or "Whole page"), an optional
  note, **🔒 Save this design now**. A tab with parts that work on their own
  can be saved part by part (owner: "if only one goes bad I only change that
  one back"): Transfer → SKU / Part# / UPC / Name and Transfer → 🚢 Container
  here (list `DSUBS` in xf-access.js; add more there). Restoring a part puts
  back only that part's code (e.g. the `xfr…` code mode='code' path, not
  Container here's `xfrGo…` / `xfrCont…`), nothing else.
- Each save is kept on the server (D1 `design_saves` + `design_save_parts`)
  with the date, who, the exact commit the website + Worker ran (from
  `version.json`, written by the Pages deploy) and the page code as served.
  Saves are only ever added: there is no route to change or delete one.
- The same panel lists every saved design of that page, newest first:
  **⬇ Download** (a .txt with the info + the page code) or **📋 For Claude**
  (one line: "Bring back <tab> (<page>) to the design saved <date> — saved
  design #N, commit <sha> …").
- When the owner gives that line or file: check out that commit
  (`git show <commit>:inventory.html`, `git show <commit>:worker/src/index.js`),
  diff that tab's code against now, and put back only that tab's code (its
  screens, rules and the Worker routes behind it). Every other tab stays as it
  is now. Re-run `node tests/keep-working.test.mjs`, show the inventory check,
  and say in the PR what was put back. If only the tab's look / steps changed
  and later fixes elsewhere depend on new code, say so plainly before merging.

## Locked

| Design | Locked on | Commit | What it covers |
|---|---|---|---|
| 🏬 Stock Out Shelving | 2026-10-07 | `347cb71` | Inventory → Stock Out Shelving: search by parent part #, pick rules (Rule #1 FBA bags, oldest first, one spot, pallets last), Pull List, Grabbed / None Found / 🔁 Replace, saved batches, and the Worker routes behind them. |

## Changes the owner asked for on a locked design

| Design | Date | Owner's words | What changed |
|---|---|---|---|
| 🏬 Stock Out Shelving | 2026-10-09 | "if there's different quantities in the box, make sure we go FIFO … when there's different quantities in the box in the same spot, let the person double check the quantities of the box" | Same part #, different box size (Each/Case): the older SKU Mgr row first (`invFifoBoxSize`), before "one spot" (shelving) and in Big Company's order. The 2-box-size check on Grabbed also covers "Found on Shelf + Pull" rows. Everything else unchanged. |
| 🏬 Stock Out Shelving | 2026-10-17 | "=OLD always first … open box or damage box … they will add FIRST after the part # (8-8-8=OLDFIRST, 8-8-8=10FIRST) … must use that first, always first" | Part #s ending in FIRST are used first (before Rule #1, pallets and "one spot"), then =OLD (before, =OLD counted as 3 letters in the plan and could come after =10). Both are taken even if that means more than one spot. Pull List: FIRST rows above =OLD. Part # check: …FIRST is a normal ending. Big Company unchanged. |
| 🏬 Stock Out Shelving | 2026-10-27 | "the Stock Out Big Company double scan to make sure they grab the right item works fine — I want it to do the same for Stock Out Shelving too, so no more click on Grabbed, they have to scan it to double check they get the right stuff" | ✓ Grabbed on a Shelving Pull List item opens the same 📷 box scan as Big Company: every case scanned, each must be the exact part # on the line (wrong item / bag size refused and kept). A box already scanned in the scan-to-grab box or 🔁 Replace counts as box 1. "It's really …" (label wrong) and 🔓 "no barcode" are Admin only. No WiFi: the phone's stock copy checks known barcodes. Pick rules, Pull List, None Found, saved batches unchanged. |
| 🏬 Stock Out Shelving | 2026-10-27 | "everything under Stock Out Big Company must be for Big Company, like ungrabbed, grabbed info; Stock Out Shelving is for Stock Out Shelving — those two need to be separated, don't share the info" | The Pull List (Ungrabbed / Grabbed / None Found, "N of M grabbed"), 📷 scan-to-grab, 🗑 Clear, ⚠ Retry, 💾 Saved For Later and the Admin "everyone's un-grabbed" card show and act on this tab's items only (Big Company = dest 'company'; everything else = Shelving). What a spot still has free still counts both tabs' items (same boxes). Pick rules unchanged. |
| 🏬 Stock Out Shelving | 2026-10-29 | "when we click on the 'stock out reports' as soon as it go under the pull list, it should auto disappear under the 'stock out reports' … it will stay there" | ⚠️ Stock Out Reports: a report on anyone's Pull List (not grabbed yet) or in an open 💾 Saved For Later batch is hidden from the list and the badge (server `onPull`: who / when; "📋 N more already on a Pull List" under the list). Off the Pull List un-grabbed (cleared, 6 PM, deleted) → it shows again. Grabbed / None Found / Resolved, pick rules and the Pull List unchanged. |
| 🏬 Stock Out Shelving | 2026-10-29 | "we already done the audit so all the SKU Mgr should be right … 'none found' … it will take down all of our inventory on that columns, now don't do it no more … still showing where they can grab on the next columns, and then report it to the 'audit' tab … so people can click on the column try to double check" | Pull List ✗ None Found (both tabs) no longer sets the spot to 0: a 0-case Stock Out tagged `[TO AUDIT] [WANTED n]` (History: who / when, before = after). The next spot is still offered first (unchanged). 🔍 Audit → ⚠ None Found card lists each spot (part #, cases on record, came for, who, when); tap → 🔁 count it; it closes when that spot is counted. Until then the lookup marks the spot (`noneFound`) and both tabs use it last (after pallets). None Found from Transfer / recount unchanged. |
| 🏬 Stock Out Shelving | 2026-10-29 | "can everyone share the 'pull list'? because sometime, if we busy, we need two people try to grab the inventory" | Pull List → 👥 Help: everyone else's un-grabbed items on this tab (walking order); tick them or "Tick the back half" → moved onto my Pull List and off theirs (`/inventory/pull/take`, recorded in `inventory_pull_take_log`; AWD claims follow). Their phone checks in every 20 s and drops them ("👥 X took N items"). Pick rules and grabbing unchanged. |
| 🏬 Stock Out Shelving | 2026-10-29 | "How if somehow the system showing need to grab under the 'pull list' we able to change the box quantities, when we click on it, build our own keyboard to type the cases we need" | Pull List cases box: tap → our number pad (`invPullCasesPad` → `xfrKeypad`, the Transfer / Audit pad) instead of a typing box (the phone keyboard never opens). The new number is saved the same way as before (`invUpdatePullCases`; a Stock Out Report follows: "was 2 · changed by"). Pick rules, Grabbed / scan, None Found, batches unchanged. |
| 🏬 Stock Out Shelving | 2026-11-14 | "those ball valve … hot (24-2-1) and cold (24-2-2) … our shelving columns only have 24-2-1 and 24-2-2 … we still have 24-2-1&2=OLD … all the 24-2-1&2=OLD we never been used, need to fix that too" | A Stock Out Shelving search for 24-2-1 (or 24-2-2) also brings the hot & cold set boxes that hold it (24-2-1&2=…, `/inventory/lookup?sets=1`), so =OLD / FIRST set boxes are used first like any other; the spot says "🔗 Hot & cold set box 24-2-1&2 — take only the 24-2-1 pieces". Big Company, Stock In and every other screen unchanged; pick rules, Pull List, scan-to-grab unchanged. |
| 🏬 Stock Out Shelving | 2026-11-17 | "for inventory out don't recommend the grandpa basement, if we have something here, get the stuff here first, except we don't have nothing here" — "only the 'Grandpa Basement' … e.g. 30-3-4=10X" — "nothing to do the BSMT" | A spot named Grandpa Basement is used last on both Stock Out tabs: every spot here first (shelves, then pallets — FIRST / =OLD here too), Grandpa Basement only for what is still missing (its FIRST / =OLD boxes first there); ⚠ None Found spots stay last of all. The spot says "🏚 Grandpa Basement — used last". BSMT unchanged; every other rule unchanged. |
| 🏬 Stock Out Shelving | 2026-11-17 | "if from the 'stock out reports' … we only need the ball valve with hot or cold, if we only request cold, we should only getting the cold, don't mix for those, if hot, only hot, if we need hot and cold, we bring hot and cold" | Replaces 2026-11-14's "24-2-1 also brings the 24-2-1&2 set boxes": a hot (24-2-1) or cold (24-2-2) search gets only that part — never the mixed set boxes. The SET (24-2-1&2) gets its own boxes first (=OLD … usual rules), then what is still missing as the same number of hot AND cold cases (each with the usual rules; short said per part). Picking by scan: a hot or cold line is sent to that part's own boxes only. |
| 🏬 Stock Out Shelving | 2026-12-01 | (photo) "for his account, the 'stock out shelving' keep have that in there, and he can't do nothing about it for sometimes now" — 499 of 500 grabbed, BO=1-6-2-8 5-3-3=2XX "✓ Submitted — 1 cases" stuck under Ungrabbed | A Pull List item already sent (✓ Submitted) but without its Grabbed mark is marked Grabbed again when the list is shown and moves to Grabbed (when = its grab / add time). Nothing re-sent, no stock change. Everything else on the tab unchanged. |
| 🏬 Stock Out Shelving | 2026-12-14 | "when we put the cases, then scan the columns, it take while to move it down to the pull list, check and make sure everything work right and fast" | ⚡ Speed only: nothing on the screen, no pick rule and no answer changed. The Worker's table set-up (CREATE … IF NOT EXISTS / ALTER … ADD COLUMN, ~90 trips one after another before the first scan after a Worker start could answer) now reads once what is there and makes only what is missing (`schemaEnsure`); sign-in reads the user, levels and roles together; the FBA listing reads go together. Test (25 ms a trip): first scan 2280 → 438 ms, every scan 298 → 191 ms, the same lookup answer byte for byte. |
