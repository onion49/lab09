import { mkdirSync, writeFileSync } from "node:fs";

const SEED = Number(process.argv[2] ?? 2026);
const COUNT = 100;
const TYPES = ["cpu", "gpu", "ram", "disk"];

// deterministyczny generator liczb losowych (to samo ziarno = ten sam wynik)
function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = mulberry32(SEED);
const int = (min, max) => Math.floor(rnd() * (max - min + 1)) + min;
const pick = (arr) => arr[int(0, arr.length - 1)];

const PREFIX = {
  cpu: ["Procesor", "CPU", "procesor"],
  gpu: ["Karta graficzna", "GPU", "karta graficzna"],
  ram: ["Pamięć RAM", "RAM", "pamięć ram"],
  disk: ["Dysk SSD", "Dysk HDD", "dysk"],
};
const SERIES = ["Żubr", "Łoś", "Śnieżka", "Ćma", "Orzeł", "Wisła", "Tatra", "Gęś", "Zefir", "Sęp"];
const MODEL = {
  cpu: ["3600", "5800", "7600", "12400", "14600"],
  gpu: ["3060", "4070", "6700", "7800", "4060"],
  ram: ["8GB", "16GB", "32GB", "64GB"],
  disk: ["256GB", "512GB", "1TB", "2TB"],
};
const PRICE = {
  cpu: [39900, 249900],
  gpu: [149900, 499900],
  ram: [14900, 89900],
  disk: [19900, 119900],
};
const DESC = {
  cpu: "Wydajny procesor do domu i biura.",
  gpu: "Karta graficzna do gier i pracy z grafiką.",
  ram: "Moduł pamięci operacyjnej o wysokiej przepustowości.",
  disk: "Szybki i niezawodny nośnik danych.",
};

const CODE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const usedCodes = new Set();
function makeCode() {
  let code;
  do {
    code = Array.from({ length: 10 }, () => CODE_CHARS[int(0, CODE_CHARS.length - 1)]).join("");
  } while (usedCodes.has(code));
  usedCodes.add(code);
  return code;
}

const BASE_TIME = Date.UTC(2025, 0, 1);
const products = [];

for (let i = 0; i < COUNT; i++) {
  const type = TYPES[i % TYPES.length]; // wszystkie kategorie po równo
  let name = `${pick(PREFIX[type])} ${pick(SERIES)} ${pick(MODEL[type])}`;

  // różna wielkość liter
  const mode = int(0, 5);
  if (mode === 0) name = name.toUpperCase();
  else if (mode === 1) name = name.toLowerCase();

  // wymuszone duplikaty nazw z różnymi ID (produkty 0 i 4 są tej samej kategorii)
  if (i === 4) name = products[0].name;

  const [minPrice, maxPrice] = PRICE[type];
  products.push({
    id: i + 1,
    code: makeCode(),
    name,
    type,
    price: int(minPrice, maxPrice), // grosze
    amount: i % 9 === 0 ? 0 : int(1, 150), // co 9. produkt niedostępny
    description: DESC[type],
    date: new Date(BASE_TIME + int(0, 600 * 24 * 3600) * 1000).toISOString(),
    image: `/images/products/${type}.svg`,
  });
}

mkdirSync("data", { recursive: true });
writeFileSync("data/products.json", JSON.stringify(products, null, 2) + "\n", "utf8");

// proste grafiki zastępcze (własne, bez zewnętrznych praw autorskich)
mkdirSync("public/images/products", { recursive: true });
for (const type of TYPES) {
  const label = type.toUpperCase();
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300" role="img" aria-label="${label}">` +
    `<rect width="400" height="300" fill="#e8eef5"/>` +
    `<text x="200" y="165" font-family="sans-serif" font-size="48" text-anchor="middle" fill="#0b5cad">${label}</text>` +
    `</svg>\n`;
  writeFileSync(`public/images/products/${type}.svg`, svg, "utf8");
}

const zero = products.filter((p) => p.amount === 0).length;
console.log(`Ziarno: ${SEED}, produktów: ${products.length}, niedostępnych: ${zero}`);