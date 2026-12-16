(() => {
  "use strict";
  // Nominal modern circulating U.S. coin weights (U.S. Mint), in grams.
  const coins = [
    { id: "penny", label: "Pennies", weight: 2.5 },
    { id: "nickel", label: "Nickels", weight: 5 },
    { id: "dime", label: "Dimes", weight: 2.268 },
    { id: "quarter", label: "Quarters", weight: 5.67 },
    { id: "half", label: "Half dollars", weight: 11.34, optional: true },
    { id: "dollar", label: "Dollar coins", weight: 8.1, optional: true },
  ];
  const $ = (q) => document.querySelector(q);
  const rows = $("[data-coin-rows]");
  if (!rows) return;
  const tareInput = $("[data-coin-tare]");
  const pennySelect = $("[data-coin-penny-type]");
  const summaryMessage = $("[data-coin-summary-message]");
  const copyButton = $("[data-coin-copy]");
  const resultStore = new Map();

  function safeNumber(raw) {
    const value = String(raw ?? "").trim();
    if (!value) return null;
    if (!/^(?:\d+\.?\d*|\.\d+)$/.test(value)) return NaN;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : NaN;
  }

  for (const coin of coins) {
    const row = document.createElement("div");
    row.className = "coin-row";
    const name = document.createElement("div");
    name.className = "coin-name";
    const label = document.createElement("label");
    label.setAttribute("for", "coin-weight-" + coin.id);
    label.textContent = coin.label;
    const grams = document.createElement("small");
    grams.textContent = coin.weight.toFixed(coin.id === "dime" ? 3 : 2) + " g each";
    grams.dataset.coinNominal = coin.id;
    name.append(label, grams);
    const weight = document.createElement("input");
    weight.id = "coin-weight-" + coin.id;
    weight.type = "number";
    weight.inputMode = "decimal";
    weight.step = "any";
    weight.min = "0";
    weight.max = "100000";
    weight.placeholder = coin.optional ? "Optional" : "0.00";
    weight.setAttribute("aria-label", coin.label + " gross weight in grams");
    weight.dataset.coinInput = coin.id;
    weight.addEventListener("input", render);
    const answer = document.createElement("div");
    answer.className = "coin-result";
    answer.setAttribute("role", "status");
    answer.setAttribute("aria-live", "polite");
    const count = document.createElement("strong");
    count.dataset.coinResult = coin.id;
    count.textContent = "—";
    const note = document.createElement("small");
    note.dataset.coinNote = coin.id;
    note.textContent = "Enter weight";
    answer.append(count, note);
    row.append(name, weight, answer);
    rows.append(row);
  }

  function render() {
    const tare = safeNumber(tareInput.value);
    const tareValid = tare !== null && Number.isFinite(tare) && tare >= 0;
    const pennyWeight = Number(pennySelect.value);
    let entered = 0;
    let warnings = 0;
    const copy = [];
    for (const coin of coins) {
      const input = $("[data-coin-input='" + coin.id + "']");
      const target = $("[data-coin-result='" + coin.id + "']");
      const note = $("[data-coin-note='" + coin.id + "']");
      const nominal = $("[data-coin-nominal='" + coin.id + "']");
      const perCoin = coin.id === "penny" ? pennyWeight : coin.weight;
      nominal.textContent = perCoin.toFixed(coin.id === "dime" || perCoin === 3.11 ? (coin.id === "dime" ? 3 : 2) : 2) + " g each";
      const gross = safeNumber(input.value);
      if (gross === null) {
        target.textContent = "—";
        note.textContent = coin.optional ? "Optional" : "Enter weight";
        note.className = "";
        resultStore.delete(coin.id);
        continue;
      }
      entered++;
      if (!Number.isFinite(gross) || gross < 0 || gross > 100000 || !tareValid || tare > gross) {
        target.textContent = "—";
        note.textContent = "Check weight / tare";
        note.className = "is-warning";
        resultStore.delete(coin.id);
        warnings++;
        continue;
      }
      const net = gross - tare;
      const rawCount = net / perCoin;
      const count = Math.round(rawCount);
      // The distance to a whole coin is an advisory diagnostic, not a
      // guaranteed tolerance across hundreds of worn coins.
      const mismatch = Math.abs(rawCount - count);
      const suspicious = mismatch > 0.22;
      target.textContent = count.toLocaleString("en-US");
      note.textContent = suspicious ? "Verify — unusual weight" : net.toFixed(2) + " g net";
      note.className = suspicious ? "is-warning" : "is-valid";
      resultStore.set(coin.id, count);
      if (suspicious) warnings++;
      copy.push(coin.label + ": " + count);
    }
    summaryMessage.textContent = !entered
      ? "Enter the weight for each sorted coin type above."
      : warnings
        ? "Check the highlighted weights before entering counts into Shift4."
        : "Estimated coin counts are ready for your Shift4 closeout.";
    copyButton.disabled = !copy.length || Boolean(warnings);
    copyButton.dataset.copyText = copy.join("\n");
    copyButton.textContent = "Copy coin counts";
  }

  tareInput.addEventListener("input", render);
  pennySelect.addEventListener("change", render);
  $("[data-coin-clear]").addEventListener("click", () => {
    rows.querySelectorAll("input").forEach((input) => { input.value = ""; });
    tareInput.value = "0";
    pennySelect.value = "2.5";
    render();
    rows.querySelector("input")?.focus();
  });
  copyButton.addEventListener("click", async () => {
    const content = copyButton.dataset.copyText || "";
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      copyButton.textContent = "✓ Copied counts";
    } catch {
      copyButton.textContent = "Copy unavailable — read counts above";
    }
  });
  render();
})();
