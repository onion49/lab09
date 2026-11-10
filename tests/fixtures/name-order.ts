// pary (id, name) z instrukcji
export const NAME_ORDER_FIXTURE: ReadonlyArray<readonly [number, string]> = [
  [2, "ALFA"],
  [1, "alfa"],
  [3, "Beta"],
  [4, "Zeta"],
  [5, "Alfa"],
  [6, "Łącznik"],
];


export const NAME_ORDER_EXPECTED_IDS = [1, 2, 5, 3, 4, 6];