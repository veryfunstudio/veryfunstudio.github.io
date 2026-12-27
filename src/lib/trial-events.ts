export type TrialEvent = "start" | "clear" | "store_open";

export function markTrial(event: TrialEvent, board: number) {
  try {
    const key = `veryfun/arrow-trial/1/${board}/${event}`;
    const count = Number(sessionStorage.getItem(key));
    if (Number.isSafeInteger(count) && count >= 0 && count < Number.MAX_SAFE_INTEGER)
      sessionStorage.setItem(key, String(count + 1));
  } catch {}
}
