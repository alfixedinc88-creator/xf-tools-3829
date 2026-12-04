# Vendor sheets → Reorder "⬆ Import vendor sheet" (JQ #1, EFF #2, YAO #3)

Owner (2026-10-20): "when I upload the info to you to work on the Import vendor sheet, make sure you know what you are
doing. Normally I just give the sheet and your **📄 Download template: vendor info** — the tab **Reorder Planner vendor
sheet**. Make sure you do the same thing for **EFF #2**."

When the owner hands over a vendor's file (JQ = #1, EFF = #2, YAO = #3), turn it into OUR template layout,
the same way for every vendor, so Reorder → ⬆ Import vendor sheet reads it right the first time.

## 1. Which kind of sheet is it?

| The file is… | Stage on Reorder | Our template (📄 Download template, Stage picked first) | Tab name |
|---|---|---|---|
| Product info: part #s, UPCs, ASINs, carton sizes, prices | (no Title, no Stage) | **Vendor info**: `Part # · Description · Item No. · Outside Box UPC Code · Inside Bag UPC Code · FBA ASIN · Inner Bag (pcs) · Master Carton (pcs) · Price per piece · Weight each (lb)` | `Vendor sheet` (the owner calls it "Reorder Planner vendor sheet") |
| An order the vendor is still making (e.g. "10-20-26 order") | 🏭 Ordered + a Title | **Order**: `Part # · Description · Item No. · Cases · Qty · Price per piece · Weight each (lb)` (+ `Master Carton (pcs)` if the vendor gives pieces per carton) | `Order` |
| A container that shipped (packing list, CIPL) | 🚢 Shipped + a Title + Made for order | **Packing list**: `Pallet · PO · Part # · Description · Item No. · Boxes (CTN) · Pieces (QTY PCS) · Pcs per box · Price per piece · Weight each (lb)` + a `TOTAL` row | `Packing list` |

The vendor's own CIPL / detailed packing list can also be imported as it is (the importer reads `CTN`, `QTY / PCS`,
`PCS/CTN`, merged 2-row headers). Use the template when the vendor's file is messy.

## 2. The numbers (most important — docs/ORDERS-AND-CONTAINERS.md)

- **Order sheets: the CARTONS are the number** (owner 2026-10-20: "the cartons are our boxes — use that number instead
  of QTY"). Units = Cases × bags per carton: the sheet's `Master Carton (pcs)` ÷ pack size, else ✏️ Case qty, else SKU
  Mgr Ea/Case ÷ pack size, else the vendor info sheet's carton. QTY is only used when no carton size is known; the
  📋 Import check lists every line where QTY and cartons disagree, and every line that used QTY.
- **Container packing lists:** Boxes (CTN) per pallet and Pieces (QTY PCS); units = pieces ÷ pack size. Pcs per box is
  checked against them (a difference is listed to count on arrival). Keep the TOTAL row so the import refuses a file that
  does not add up.
- Never invent or round a quantity. A line with a part # but no cartons / pieces is listed, not guessed.

## 3. Part #s

- Our part # format: `24-6-7=10`, `30-4-6=10X`, `24-2-1&2=10X`. One row per pack size.
- The importer cleans `==` → `=`, a trailing `-` / `_` / `.` / `+`, and `=10-X` → `=10X`. A vendor code that is not our
  part # is mapped once with ✏️ / "Map to part #" (remembered for every import).
- `…C=…` part #s that are their own item (vendor list) stay as written.
- UPCs as TEXT (leading zeros stay); the outside box UPC in `Outside Box UPC Code`, the inside bag UPC in `Inside Bag UPC
  Code` (26-4-3=100 once had them swapped — 🔢 Check every UPC catches it).

## 4. Doing it (for Claude)

1. Read every tab of the vendor's file; find the header row (it may not be row 1; JQ and EFF put a title block on top).
2. Map each vendor column to the template column above, by meaning (not position), the same way for JQ #1 and EFF #2 —
   only the vendor picked on Reorder differs. Names the importer already understands: cartons = `Cartons` / `Cases` /
   `CTN` / `CTNS` / `Boxes`; pieces = `QTY` / `PCS` / `Quantity`; pieces per carton = `PCS/CTN` / `per carton` /
   `Master Carton`. If a column's meaning is unclear (bags or pieces? per carton or total?), ask the owner — don't guess.
   (No EFF or JQ sample file is kept in this repo yet; when the owner sends one, note its exact column names here.)
   - **EFF #2 CIPL** (`CIPL_ZZ026114-ALFIXED.xls`, 2026-12-03), two tabs:
     - `INVOICE`: header on row 8 — `PO · ITEM ID · NAME/DESCRIPTION · Part Number · QUANTIT IN(PCS) · UNIT PRICE ·
       TOTAL AMOUNT`. `Part Number` lists every pack size in one cell, split by `/` (one price for all). PO written on
       the first row of each PO only. A `BANK FEE` row (not goods).
     - `PACKING LIST`: 2-row header on rows 11–12 — `Pallet NO: · ITEM NO · NAME/DESCRIPTION · Part Number · QTY
       (= pcs per carton) · N.W. · G.W. (kg per carton) · Total: CTN · QTY (total pcs) · N.W. · G.W. · 长 宽 高 · CBM ·
       PO/NO.`. Pallet # and PO only on a pallet's first row; description only on a product's first row; a part # can
       be on two pallets (5-3-1=10 on pallets 3 and 5). A `PALLET WEIGHT` row (no part #) and a `TOTAL: · 9PKGS ·
       CTN · QTY` row at the end.
     - Template made from it: Boxes = `CTN`, Pieces = total `QTY`, Pcs per box = first `QTY`, Price per piece from
       the INVOICE by part #, Weight each (lb) = N.W. per carton (kg) ÷ pcs per carton × 2.20462.
   - **JQ #1 order** (`JQ_PO_2026-10-21_1_1.xlsx`, 2026-12-04): our own Reorder PO download, edited by the owner. Tab
     `Order`, header on row 1 — `Priority · Part # · Outside Box UPC Code · Inside Bag UPC Code · Description · Order Qty
     (pieces) · Cases · Pieces per Case (original box)`. Row 2 is the download's `TOTAL` row (stale after edits — the
     importer would read it as a part #, so it is dropped). `Order Qty (pieces)` is a formula = Cases × Pieces per Case.
     A second tab `Sheet1` is sales history (not an order). Priority `URGENT - ship in the FIRST container` has no
     column in the Order template.
     - Template made from it: Cases = `Cases`, Master Carton (pcs) = `Pieces per Case (original box)`, Qty = pieces ÷
       pack size (left empty when that is not a whole number of bags — the cartons count anyway).
   - **JQ #1 proforma invoice** (`JQ_Price_Quotation_10_27_2026_2_2.xlsx`, order no. XFJQ2026006, 2026-12-04): one tab
     `总单`, title block on top, header on row 15 — `Ln · PICTURE · JQ ITEM NO. · X Part # · Out Side Box UPC CODE · 特殊打包
     (packing note, e.g. "10个打包1大包", sometimes "1箱装400个" = pcs per carton) · 内箱袋子UPC CODE (inside bag UPC) ·
     Description · ORDER Q'TY (pieces) · FOB PRICE (per piece) · Total · Remarks`, a `TOTAL` row, then bank info. Item No.
     and Description only on a product's first row. Part #s can carry a trailing space or a lower-case `x`. NO cartons
     column: it was the vendor's copy of the 10-21 order (same 102 lines and pieces + 4 new lines), so its Cases / Master
     Carton came from that order and the 4 new lines went in by Qty. Import it with the SAME Title as the order it
     confirms (merge), never a new Title, or the pieces count twice.
   - **JQ #1 "what's left" sheet** (`11-20大柜装剩下货清单.xlsx`, `JQ_Price_Quotation_….xlsx`, 2026-12-04), for 📋 What's left →
     ⬆ Compare with the vendor's sheet: tab `总单`, header on row 15 — `Ln · PICTURE · JQ ITEM NO. · X Part # · Out Side Box
     UPC CODE · 特殊打包 · 内箱袋子UPC CODE · Description · ORDER Q'TY · FOB PRICE · Total · Remarks`, a `TOTAL` row, bank info
     under it. **ORDER Q'TY is PIECES** (Total = Q'TY × price per piece); the compare reads Qty as units, so our sheet has
     `Qty` = pieces ÷ pack size (every JQ line divides evenly) and JQ's pieces in a `JQ pieces` column (not read). A second
     tab `急需先运的产品` (urgent, ship first) repeats lines of `总单` — leave it out (the compare reads every tab, it would
     count them twice). Item No. and Description only on a product's first row (fill them down). First upload as pieces
     showed 1,805,360 pcs vs 129,690 — that is the sign Qty was read as pieces.
3. Write the template file (.xlsx, the tab name from the table above, UPC columns as text).
4. Check before handing it back, and show the owner a table: lines, part #s, cartons, pieces (and pallets for a
   container) in the vendor's file vs in ours — each ✅ match. Anything left out is listed with why.
5. The owner imports it: Reorder → Vendor (#1 / #2 / #3) → Title → Stage → ⬆ Import vendor sheet, then reads the
   📋 Import check (cartons counted, QTY that disagreed, lines not counted).
