// FAIL-TEST: plik tymczasowy do eksperymentu z awarią, usunąć przed finalnym buildem
export function maybeFail(phase: "details" | "metadata"): void {
  if (process.env.FORCE_FAIL === phase) {
    throw new Error(`Wymuszona awaria (${phase})`);
  }
}