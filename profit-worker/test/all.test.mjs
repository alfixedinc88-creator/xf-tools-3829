// Numbers check for 📊 Profit — every marketplace (CLAUDE.md: numbers must add up).
// Run:  node profit-worker/test/all.test.mjs
// One part (30-3-4) in 5 pack sizes on all 4 marketplaces, FBA and FBM, a box with 2 different items, an old SKU
// mapped to a part #, a SKU with no part #, a label from a store we don't sell on, a label for a SKU with no sales.
// SKU Mgr: 30-3-4=10X $0.20 / piece, 30-3-4=100 $0.18 (newer). Import & container +30 %. Every number by hand.
import { buildAll, skuMgrPrices, marketOfChannel } from '../src/all.js';

let fails = 0;
const eq = (name, got, want) => {
  const ok = typeof want === 'number' ? got != null && Math.abs(got - want) < 0.005 : got === want;
  if (!ok) fails++;
  console.log(`${ok ? '✅' : '❌'} ${name}: expected ${want}, counted ${got}`);
};

const priceOf = skuMgrPrices([
  { part_num: '30-3-4=10X', price: 0.20, updated_at: '2026-10-01' },
  { part_num: '30-3-4=100', price: 0.18, updated_at: '2026-11-01' },
  { part_num: '28-2-8=25', price: 0, updated_at: '2026-11-01' },
]);
const sales = [
  { market: 'amazon', sku: '30-3-4=10X', units: 10, revenue: 129.80 },   // FBA
  { market: 'amazon', sku: '30-3-4=100', units: 2, revenue: 70.00 },     // FBM
  { market: 'ebay', sku: '30-3-4=50', units: 3, revenue: 60.00 },
  { market: 'ebay', sku: '30-3-4=10X', units: 5, revenue: 30.00 },
  { market: 'ebay', sku: 'ZZ-9999', units: 1, revenue: 9.99 },          // no part #
  { market: 'walmart', sku: '30-3-4=10X', units: 4, revenue: 52.00 },
  { market: 'shopify', sku: 'AB-XY12-QZ', units: 6, revenue: 36.00 },    // old SKU → 30-3-4=5
];
const labels = [
  { channel: 'Amazon US', items: [{ s: '30-3-4=100', q: 2 }], cost: 9.00 },
  { channel: 'eBay', items: [{ s: '30-3-4=50', q: 1 }, { s: 'ZZ-9999', q: 1 }], cost: 8.00 },   // shared 4 + 4
  { channel: 'eBay', items: [{ s: '30-3-4=50', q: 2 }], cost: 6.00 },
  { channel: 'eBay', items: [{ s: '30-3-4=10X', q: 5 }], cost: 12.00 },
  { channel: 'Walmart', items: [{ s: '30-3-4=10X', q: 4 }], cost: 7.20 },
  { channel: 'XFitting Website', items: [{ s: '30-3-4=5', q: 6 }], cost: 5.40 },               // → the one Shopify listing of 30-3-4=5
  { channel: 'Etsy', items: [{ s: '1-1-1', q: 1 }], cost: 4.00 },                              // store we don't sell on here
  { channel: 'eBay', items: [{ s: '99-9-9=1', q: 1 }], cost: 3.00 },                           // no eBay listing sold in the days
];
const res = buildAll({ sales, labels, priceOf, alias: { 'AB-XY12-QZ': '30-3-4=5' }, fba: new Set(['30-3-4=10X']),
  settings: { importPct: 30, thinPct: 15 } });
const row = (m, sku) => res.rows.find(r => r.market === m && r.sku === sku);

console.log('— Store names → marketplace');
eq('"Amazon US" → amazon', marketOfChannel('Amazon US'), 'amazon');
eq('"XFitting Website" → shopify', marketOfChannel('XFitting Website'), 'shopify');
eq('"Etsy" → not one of ours', marketOfChannel('Etsy'), null);

console.log('— Per listing');
let r = row('amazon', '30-3-4=10X');
eq('Amazon =10X FBA fees (15% × 129.80 + 10 × $3.50 FBA)', r.fees, 54.47); eq('…shipping (FBA)', r.shipping, 0);
eq('…cost (10 × 10 pcs × $0.20 × 1.30)', r.cost, 26.00); eq('…profit', r.profit, 49.33); eq('…status', r.status, 'good');
r = row('amazon', '30-3-4=100');
eq('Amazon =100 FBM fees', r.fees, 10.50); eq('…label', r.shipping, 9.00); eq('…cost (2 × 100 × $0.18 × 1.30)', r.cost, 46.80);
eq('…profit (70 − 10.50 − 9 − 46.80)', r.profit, 3.70); eq('…status (5.3% < 15%)', r.status, 'thin');
r = row('ebay', '30-3-4=50');
eq('eBay =50 fees (13.6% × 60 + 3 × $0.40)', r.fees, 9.36); eq('…labels (4 shared + 6)', r.shipping, 10.00);
eq('…cost from the same parent part # (3 × 50 × $0.18 × 1.30)', r.cost, 35.10); eq('…profit', r.profit, 5.54); eq('…status', r.status, 'thin');
r = row('ebay', '30-3-4=10X');
eq('eBay =10X profit (30 − 6.08 − 12 − 13)', r.profit, -1.08); eq('…status', r.status, 'loss');
r = row('ebay', 'ZZ-9999');
eq('eBay ZZ-9999: no part # → profit blank, not $0', r.profit, null); eq('…status', r.status, 'nocost'); eq('…its half of the shared label', r.shipping, 4.00);
r = row('walmart', '30-3-4=10X');
eq('Walmart =10X fees (15%)', r.fees, 7.80); eq('…profit (52 − 7.80 − 7.20 − 10.40)', r.profit, 26.60);
r = row('shopify', 'AB-XY12-QZ');
eq('Shopify old SKU → part #', r.part, '30-3-4=5'); eq('…label found by part #', r.shipping, 5.40);
eq('…fees (2.9% × 36 + 6 × $0.30)', r.fees, 2.84); eq('…cost (6 × 5 × $0.18 × 1.30)', r.cost, 7.02); eq('…profit', r.profit, 20.74);

console.log('— Totals = sum of rows = what came in');
const T = res.totals.all, sum = k => res.rows.reduce((a, x) => a + (x[k] || 0), 0);
eq('units', T.units, 31); eq('units = sales reports', res.check.units[0], res.check.units[1]);
eq('revenue', T.revenue, 387.79); eq('revenue = sum of rows', T.revenue, sum('revenue'));
eq('fees', T.fees, 92.81); eq('fees = sum of rows', T.fees, sum('fees'));
eq('shipping on listings', T.shipping, 47.60); eq('labels not matched (Etsy $4 + 99-9-9=1 $3), shown', res.unmatchedLabels.total, 7.00);
eq('shipping on listings + not matched = every label paid ($54.60)', res.check.shipping[0], 54.60);
eq('product cost (listings with a cost)', T.cost, 138.32); eq('cost = sum of rows', T.cost, sum('cost'));
eq('profit (listings with a cost)', T.profit, 104.83); eq('profit = sum of rows', T.profit, sum('profit'));
eq('listings with no cost: shown, not in profit', T.noCostListings, 1); eq('…their revenue', T.noCostRevenue, 9.99);
eq('eBay alone: revenue', res.totals.ebay.revenue, 99.99); eq('eBay alone: profit (5.54 − 1.08)', res.totals.ebay.profit, 4.46);
eq('marketplaces add up to the total profit', MARKETS_SUM(res.totals), T.profit);
eq('self-check', res.checkOk, true);

console.log('— Import & container % = 0 / real Amazon fees');
const z = buildAll({ sales, labels, priceOf, alias: { 'AB-XY12-QZ': '30-3-4=5' }, fba: new Set(['30-3-4=10X']), settings: { importPct: 0 } });
eq('cost with 0% (138.32 / 1.30)', z.totals.all.cost, 106.40);
const a = buildAll({ sales: [sales[0]], labels: [], priceOf, fba: new Set(['30-3-4=10X']), amazonActual: { '30-3-4=10X': { units: 4, fees: 20.00 } }, settings: { importPct: 30 } });
eq('Amazon real fees used when pulled ($5.00 / unit × 10)', a.rows[0].fees, 50.00); eq('…marked real', a.rows[0].feeSrc, 'Amazon (real, per unit)');

function MARKETS_SUM(t) { return Math.round((t.amazon.profit + t.ebay.profit + t.walmart.profit + t.shopify.profit) * 100) / 100; }
console.log(fails ? `\n❌ ${fails} check(s) failed` : '\n✅ all checks match');
process.exit(fails ? 1 : 0);
