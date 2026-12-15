const LOTTERIES = {
  megasena: { name: "Mega-Sena", max: 60, count: 6 },
  lotofacil: { name: "Lotofácil", max: 25, count: 15 },
  quina: { name: "Quina", max: 80, count: 5 },
  custom: { name: "Personalizado", max: 60, count: 6 }
};

function randomInt(maxExclusive) {
  const range = 0x100000000;
  const limit = range - (range % maxExclusive);
  const value = new Uint32Array(1);

  do {
    crypto.getRandomValues(value);
  } while (value[0] >= limit);

  return value[0] % maxExclusive;
}

function generateNumbers(max, count) {
  if (!Number.isInteger(max) || !Number.isInteger(count) || max < 2 || count < 1 || count > max) {
    throw new RangeError("Escolha um limite válido e uma quantidade entre 1 e esse limite.");
  }

  const pool = Array.from({ length: max }, (_, index) => index + 1);
  for (let index = pool.length - 1; index > 0; index--) {
    const swapIndex = randomInt(index + 1);
    [pool[index], pool[swapIndex]] = [pool[swapIndex], pool[index]];
  }

  return pool.slice(0, count).sort((a, b) => a - b);
}

function scoreBalance(numbers, max) {
  const odds = numbers.filter(number => number % 2 !== 0).length;
  const evenCount = numbers.length - odds;
  const bucketCount = Math.min(5, numbers.length);
  const buckets = Array(bucketCount).fill(0);

  for (const number of numbers) {
    const bucket = Math.min(bucketCount - 1, Math.floor(((number - 1) * bucketCount) / max));
    buckets[bucket]++;
  }

  const idealBucketSize = numbers.length / bucketCount;
  const bucketPenalty = buckets.reduce((total, size) => total + (size - idealBucketSize) ** 2, 0);

  return Math.abs(odds - evenCount) * 2 + bucketPenalty;
}

function generateBalancedNumbers(max, count) {
  let bestNumbers = generateNumbers(max, count);
  let bestScore = scoreBalance(bestNumbers, max);

  for (let attempt = 0; attempt < 400; attempt++) {
    const candidate = generateNumbers(max, count);
    const score = scoreBalance(candidate, max);
    if (score < bestScore) {
      bestNumbers = candidate;
      bestScore = score;
    }
  }

  return bestNumbers;
}

function analyzeNumbers(numbers, max) {
  const odds = numbers.filter(number => number % 2 !== 0).length;
  const sum = numbers.reduce((total, number) => total + number, 0);
  const midpoint = max / 2;
  const lower = numbers.filter(number => number <= midpoint).length;
  const higher = numbers.length - lower;
  const bucketCount = Math.min(5, numbers.length);
  const buckets = Array(bucketCount).fill(0);

  for (const number of numbers) {
    const bucket = Math.min(bucketCount - 1, Math.floor(((number - 1) * bucketCount) / max));
    buckets[bucket]++;
  }

  return {
    even: numbers.length - odds,
    odd: odds,
    sum,
    lower,
    higher,
    buckets
  };
}

function initializeLotteryApp() {
  const lotterySelect = document.querySelector("#lottery");
  const maxInput = document.querySelector("#max-number");
  const countInput = document.querySelector("#number-count");
  const countHint = document.querySelector("#count-hint");
  const generateButton = document.querySelector("#generate");
  const copyButton = document.querySelector("#copy");
  const results = document.querySelector("#results");
  const numberList = document.querySelector("#number-list");
  const statisticsList = document.querySelector("#statistics-list");
  const status = document.querySelector("#status");
  let currentNumbers = [];

  function updateCountHint() {
    if (lotterySelect.value !== "custom") {
      return;
    }

    const max = Number(maxInput.value);
    countInput.max = Number.isInteger(max) && max >= 2 && max <= 99 ? max : 99;
    countHint.textContent = Number.isInteger(max) && max >= 2 && max <= 99
      ? `Escolha de 1 a ${max} números.`
      : "Informe um limite entre 2 e 99.";
  }

  function updateLotterySettings() {
    const lottery = LOTTERIES[lotterySelect.value];
    const custom = lotterySelect.value === "custom";
    maxInput.disabled = !custom;
    maxInput.value = lottery.max;
    countInput.value = lottery.count;
    countInput.max = lottery.max;
    countHint.textContent = `Padrão da ${lottery.name}: ${lottery.count} números.`;
    updateCountHint();
    status.textContent = "";
    status.classList.remove("status-success");
    results.hidden = true;
  }

  function showStatistics(numbers, max) {
    const stats = analyzeNumbers(numbers, max);
    const ranges = stats.buckets.map((amount, index) => {
      const start = Math.ceil(index * max / stats.buckets.length) + 1;
      const end = Math.ceil((index + 1) * max / stats.buckets.length);
      return `${start}–${end}: ${amount}`;
    });

    const items = [
      ["Pares e ímpares", `${stats.even} pares · ${stats.odd} ${stats.odd === 1 ? "ímpar" : "ímpares"}`],
      ["Faixa baixa / alta", `${stats.lower} ${stats.lower === 1 ? "baixo" : "baixos"} · ${stats.higher} ${stats.higher === 1 ? "alto" : "altos"}`],
      ["Soma dos números", String(stats.sum)],
      ["Distribuição por faixa", ranges.join(" · ")]
    ];

    statisticsList.replaceChildren(...items.map(([label, value]) => {
      const item = document.createElement("div");
      item.className = "stat-item";
      const title = document.createElement("span");
      title.textContent = label;
      const detail = document.createElement("strong");
      detail.textContent = value;
      item.append(title, detail);
      return item;
    }));
  }

  function renderNumbers(numbers, max) {
    currentNumbers = numbers;
    numberList.replaceChildren(...numbers.map(number => {
      const item = document.createElement("li");
      item.className = "number-ball";
      item.textContent = String(number).padStart(2, "0");
      return item;
    }));
    showStatistics(numbers, max);
    results.hidden = false;
    status.textContent = "";
    status.classList.remove("status-success");
  }

  lotterySelect.addEventListener("change", updateLotterySettings);
  maxInput.addEventListener("input", updateCountHint);
  generateButton.addEventListener("click", () => {
    const max = Number(maxInput.value);
    const count = Number(countInput.value);
    const validMax = Number.isInteger(max) && max >= 2 && max <= 99;
    const validCount = Number.isInteger(count) && count >= 1 && count <= max;

    if (!validMax) {
      status.textContent = "Informe um limite entre 2 e 99.";
      status.classList.remove("status-success");
      maxInput.focus();
      return;
    }
    if (!validCount) {
      status.textContent = `Informe uma quantidade entre 1 e ${max}.`;
      status.classList.remove("status-success");
      countInput.focus();
      return;
    }

    const strategy = document.querySelector('input[name="strategy"]:checked').value;
    const numbers = strategy === "balanced"
      ? generateBalancedNumbers(max, count)
      : generateNumbers(max, count);
    renderNumbers(numbers, max);
  });

  copyButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(currentNumbers.join(", "));
      status.textContent = "Números copiados.";
      status.classList.add("status-success");
    } catch (error) {
      status.textContent = "Não foi possível copiar. Selecione os números e copie manualmente.";
      status.classList.remove("status-success");
    }
  });

  updateLotterySettings();
}

if (typeof document !== "undefined") {
  initializeLotteryApp();
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { analyzeNumbers, generateBalancedNumbers, generateNumbers, scoreBalance };
}
