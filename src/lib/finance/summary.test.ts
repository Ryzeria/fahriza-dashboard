import { test } from "node:test";
import assert from "node:assert/strict";
import { accountBalances, budgetStatus, cashflow, expenseByCategory, monthRange, monthSummary, shiftMonth } from "./summary";

const txns = [
  { kind: "income", amount: "10000000", occurred_on: "2026-12-01", account_id: "bank", transfer_account_id: null, category_id: "gaji" },
  { kind: "expense", amount: 1500000, occurred_on: "2026-12-03", account_id: "bank", transfer_account_id: null, category_id: "makan" },
  { kind: "expense", amount: 500000, occurred_on: "2026-12-05", account_id: "cash", transfer_account_id: null, category_id: "makan" },
  { kind: "expense", amount: 300000, occurred_on: "2026-12-06", account_id: "cash", transfer_account_id: null, category_id: "transport" },
  { kind: "transfer", amount: 1000000, occurred_on: "2026-12-02", account_id: "bank", transfer_account_id: "cash", category_id: null },
  { kind: "expense", amount: 200000, occurred_on: "2026-11-30", account_id: "cash", transfer_account_id: null, category_id: "makan" },
];

test("Saldo akun termasuk transfer", () => {
  const b = accountBalances(
    [
      { id: "bank", opening_balance: 2000000 },
      { id: "cash", opening_balance: "100000" },
    ],
    txns,
  );
  assert.equal(b.bank, 2000000 + 10000000 - 1500000 - 1000000);
  assert.equal(b.cash, 100000 - 500000 - 300000 + 1000000 - 200000);
});

test("Ringkasan bulan tidak menghitung transfer", () => {
  const s = monthSummary(txns, "2026-12");
  assert.equal(s.income, 10000000);
  assert.equal(s.expense, 2300000);
  assert.equal(s.net, 7700000);
  assert.equal(s.savingsRate, 0.77);
  assert.equal(monthSummary(txns, "2026-10").savingsRate, null);
});

test("Pengeluaran per kategori dan status anggaran", () => {
  assert.deepEqual(expenseByCategory(txns, "2026-12"), [
    { categoryId: "makan", amount: 2000000 },
    { categoryId: "transport", amount: 300000 },
  ]);
  const st = budgetStatus(
    [
      { category_id: "makan", amount: 1800000 },
      { category_id: "transport", amount: "350000" },
      { category_id: "hiburan", amount: 500000 },
    ],
    txns,
    "2026-12",
  );
  assert.equal(st[0].state, "over");
  assert.equal(st[1].state, "warning");
  assert.equal(st[2].state, "ok");
  assert.equal(st[2].remaining, 500000);
});

test("Utilitas bulan dan arus kas", () => {
  assert.deepEqual(monthRange("2026-02"), { start: "2026-02-01", end: "2026-02-28" });
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  const cf = cashflow(txns, "2026-12", 3);
  assert.deepEqual(cf.map((c) => c.month), ["2026-10", "2026-11", "2026-12"]);
  assert.equal(cf[1].expense, 200000);
});
