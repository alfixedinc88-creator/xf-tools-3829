// Profit per listing on EVERY marketplace (Amazon, eBay, Walmart, Shopify) — the pure math, no D1 / network,
// tested with plain Node (profit-worker/test/all.test.mjs).
//
// Owner (2026-12-30): "check which listing we lost money, and which make money … SKU Mgr cost … a % for the cost of
// the import and container fees … all the Amazon, eBay, Walmart, Shopify fees … plus the shipping fees, then total of
// the make or lost for each listing … so we can work one by one to see which one we increase the price or not".
//
// For each listing (marketplace × SKU) over the chosen days:
//   revenue  = what it sold for (the marketplace's own sales report, saved weekly by the main worker)
//   fees     = the marketplace's fees: Amazon's REAL fees when they were pulled (Finances API), else an estimate
//              from the fee rates on the page (% of the sale + $ per unit, + FBA fee per unit for FBA listings)
//   shipping = the shipping labels we paid (Pack & Ship's label costs); a label for a box with several items is
//              shared out by quantity, the shares add up to 100%
//   cost     = units × pieces per unit (30-3-4=10X → 10) × SKU Mgr price per piece × (1 + import & container %)
//   profit   = revenue − fees − shipping − cost

import { cleanPart, isPartNumber, baseOf, packOf } from './calc.js';

export const MARKETS = ['amazon', 'ebay', 'walmart', 'shopify'];
export const MARKET_NAME = { amazon: 'Amazon', ebay: 'eBay', walmart: 'Walmart', shopify: 'Shopify' };
// Starting fee rates (the page lets the owner change every one; saved with who / when).
export const DEFAULT_FEES = {
  amazon: { pct: 15, perUnit: 0, fbaPerUnit: 3.5 },
  ebay: { pct: 13.6, perUnit: 0.4 },
  walmart: { pct: 15, perUnit: 0 },
  shopify: { pct: 2.9, perUnit: 0.3 },
};
const r2 = v => Math.round((+v || 0) * 100) / 100;

// The marketplace an order came from, by the store name Veeqo gives it.
export function marketOfChannel(ch) {
  const c = String(ch || '').toLowerCase();
  if (/amazon/.test(c)) return 'amazon';
  if (/ebay/.test(c)) return 'ebay';
  if (/walmart/.test(c)) return 'walmart';
  if (/shopify|website|xfitting\.com|web store|webstore/.test(c)) return 'shopify';
  return null;
}

// SKU Mgr price per piece for a part #: the part # itself, else the same item with another letter (=10 for =10X),
// else any pack of the same parent part #; the newest SKU Mgr row wins. `ml` = [{part_num, price, updated_at}].
export function skuMgrPrices(ml) {
  const exact = {}, samePack = {}, base = {};
  [...(ml || [])].filter(r => +r.price > 0 && r.part_num).sort((a, b) => String(a.updated_at || '').localeCompare(String(b.updated_at || '')))
    .forEach(r => {
      const p = cleanPart(r.part_num), v = { price: +r.price, from: p };
      exact[p] = v; samePack[baseOf(p) + '=' + packOf(p)] = v; base[baseOf(p)] = v;
    });
  return function (part) {
    if (!part) return null;
    if (exact[part]) return { cpp: exact[part].price, src: 'SKU Mgr' };
    const sp = samePack[baseOf(part) + '=' + packOf(part)]; if (sp) return { cpp: sp.price, src: 'SKU Mgr of ' + sp.from + ' (same item)' };
    const b = base[baseOf(part)]; if (b) return { cpp: b.price, src: 'SKU Mgr of ' + b.from + ' (same parent part #)' };
    return null;
  };
}

// sales:   [{ market, sku, units, revenue }]  — one per listing (already added up over the days)
// labels:  [{ market (or channel), order, cost, items: [{ s, q }] }] — label costs of shipped boxes in the days
// priceOf: part # → { cpp, src } | null (skuMgrPrices)
// alias:   { RAW SKU: part # } (Reorder Planner ✏️ SKU map)
// fba:     Set of Amazon SKUs that are FBA
// amazonActual: { SKU: { units, fees } } — real Amazon fees pulled by this worker (optional)
// settings: { importPct, thinPct, fees: { amazon: {pct, perUnit, fbaPerUnit}, ebay: {pct, perUnit}, … } }
export function buildAll({ sales, labels, priceOf, alias, fba, amazonActual, settings }) {
  settings = settings || {}; alias = alias || {}; fba = fba || new Set(); amazonActual = amazonActual || {};
  const importPct = +settings.importPct || 0, thin = settings.thinPct != null ? +settings.thinPct : 15;
  const fees = {}; MARKETS.forEach(m => { fees[m] = Object.assign({}, DEFAULT_FEES[m], (settings.fees || {})[m] || {}); });
  const partOf = sku => { const up = String(sku || '').trim().toUpperCase(); const a = alias[up] || alias[cleanPart(up)]; const p = cleanPart(a || up); return { part: isPartNumber(p) ? p : '', mapped: !!a }; };

  // One row per listing.
  const rows = {}, rowKey = (m, sku) => m + '|' + String(sku || '').trim().toUpperCase();
  let salesRevenue = 0, salesUnits = 0;
  for (const s of sales || []) {
    if (!MARKETS.includes(s.market)) continue;
    const k = rowKey(s.market, s.sku), pm = partOf(s.sku);
    const r = rows[k] = rows[k] || { key: k, market: s.market, sku: String(s.sku).trim(), part: pm.part, mapped: pm.mapped, units: 0, revenue: 0, shipping: 0, labels: 0 };
    r.units += +s.units || 0; r.revenue += +s.revenue || 0;
    salesUnits += +s.units || 0; salesRevenue += +s.revenue || 0;
  }
  // Labels → the listing they shipped: the same SKU on that marketplace, else the one listing of that part # there.
  const byPart = {}; Object.values(rows).forEach(r => { if (r.part) (byPart[r.market + '|' + r.part] = byPart[r.market + '|' + r.part] || []).push(r); });
  let labelsTotal = 0, labelsNoMarket = 0, labelsNoListing = 0; const unmatched = {};
  for (const L of labels || []) {
    const cost = +L.cost || 0; if (!(cost > 0)) continue;
    labelsTotal += cost;
    const m = MARKETS.includes(L.market) ? L.market : marketOfChannel(L.channel);
    const items = (L.items || []).filter(i => i && i.s), qty = items.reduce((a, i) => a + (+i.q || 1), 0);
    if (!m) { labelsNoMarket += cost; const u = unmatched['(' + (L.channel || 'unknown store') + ')'] = (unmatched['(' + (L.channel || 'unknown store') + ')'] || 0) + cost; continue; }
    if (!items.length) { labelsNoListing += cost; unmatched[MARKET_NAME[m] + ': box with no items saved'] = (unmatched[MARKET_NAME[m] + ': box with no items saved'] || 0) + cost; continue; }
    for (const i of items) {
      const share = cost * (+i.q || 1) / qty;
      let r = rows[rowKey(m, i.s)];
      if (!r) { const p = partOf(i.s).part, c = p && byPart[m + '|' + p]; if (c && c.length === 1) r = c[0]; }
      if (r) { r.shipping += share; r.labels++; }
      else { labelsNoListing += share; const u = MARKET_NAME[m] + ': ' + String(i.s).toUpperCase(); unmatched[u] = (unmatched[u] || 0) + share; }
    }
  }

  const out = Object.values(rows).map(r => {
    const f = fees[r.market], isFba = r.market === 'amazon' && (fba.has(r.sku.toUpperCase()) || fba.has(r.sku));
    let fee = 0, feeSrc = 'estimate';
    const act = r.market === 'amazon' && (amazonActual[r.sku] || amazonActual[r.sku.toUpperCase()]);
    if (act && act.units > 0) { fee = act.fees / act.units * r.units; feeSrc = 'Amazon (real, per unit)'; }
    else fee = r.revenue * (+f.pct || 0) / 100 + r.units * (+f.perUnit || 0) + (isFba ? r.units * (+f.fbaPerUnit || 0) : 0);
    const pack = packOf(r.part), cp = r.part && priceOf ? priceOf(r.part) : null;
    const cost = cp ? r.units * pack * cp.cpp * (1 + importPct / 100) : null;
    const profit = cost == null ? null : r.revenue - fee - r.shipping - cost;
    const margin = profit != null && r.revenue > 0 ? profit / r.revenue * 100 : null;
    let status = 'good';
    if (cost == null) status = 'nocost'; else if (profit < 0) status = 'loss'; else if (margin == null || margin < thin) status = 'thin';
    const flags = [];
    if (!r.part) flags.push('SKU not mapped to a part # (Reorder → 🔗 SKU Map)');
    else if (!cp) flags.push('no SKU Mgr price for ' + r.part);
    if (!isFba && r.units > 0 && !(r.shipping > 0)) flags.push('no shipping label found');
    if (feeSrc === 'estimate') flags.push('fees estimated');
    return {
      key: r.key, market: r.market, sku: r.sku, part: r.part, mapped: r.mapped, fba: isFba, pack, units: r.units,
      revenue: r2(r.revenue), fees: r2(fee), feeSrc, shipping: r2(r.shipping), labels: r.labels,
      costPerPiece: cp ? cp.cpp : null, costSrc: cp ? cp.src : null, cost: cost == null ? null : r2(cost),
      profit: profit == null ? null : r2(profit), perUnit: profit != null && r.units > 0 ? r2(profit / r.units) : null,
      margin: margin == null ? null : Math.round(margin * 10) / 10, profitBeforeCost: r2(r.revenue - fee - r.shipping), status, flags,
    };
  });

  // Totals per marketplace and overall, from the rows; checked against the inputs.
  const blank = () => ({ listings: 0, units: 0, revenue: 0, fees: 0, shipping: 0, cost: 0, profit: 0, noCostListings: 0, noCostRevenue: 0, loss: 0, thin: 0, good: 0 });
  const totals = { all: blank() }; MARKETS.forEach(m => { totals[m] = blank(); });
  for (const r of out) for (const t of [totals[r.market], totals.all]) {
    t.listings++; t.units += r.units; t.revenue += r.revenue; t.fees += r.fees; t.shipping += r.shipping;
    if (r.profit == null) { t.noCostListings++; t.noCostRevenue += r.revenue; } else { t.cost += r.cost; t.profit += r.profit; t[r.status]++; }
  }
  Object.values(totals).forEach(t => {
    ['revenue', 'fees', 'shipping', 'cost', 'profit', 'noCostRevenue'].forEach(k => { t[k] = r2(t[k]); });
    t.margin = t.revenue - t.noCostRevenue > 0 ? Math.round(t.profit / (t.revenue - t.noCostRevenue) * 1000) / 10 : null;
  });
  const tol = 0.005 * out.length + 0.01;
  const check = {
    units: [totals.all.units, salesUnits],
    revenue: [totals.all.revenue, r2(salesRevenue)],
    // every label $ is either on a listing or in "not matched" — nothing dropped, nothing twice
    shipping: [r2(totals.all.shipping + labelsNoMarket + labelsNoListing), r2(labelsTotal)],
  };
  const checkOk = Math.abs(check.units[0] - check.units[1]) < 1e-6 && Math.abs(check.revenue[0] - check.revenue[1]) <= tol && Math.abs(check.shipping[0] - check.shipping[1]) <= tol;
  return {
    rows: out, totals, check, checkOk,
    unmatchedLabels: { total: r2(labelsNoMarket + labelsNoListing), noMarket: r2(labelsNoMarket), noListing: r2(labelsNoListing),
      list: Object.entries(unmatched).map(([what, cost]) => ({ what, cost: r2(cost) })).sort((a, b) => b.cost - a.cost) },
    settings: { importPct, thinPct: thin, fees },
  };
}
