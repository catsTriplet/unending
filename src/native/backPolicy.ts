export type HistoryNav = "PUSH" | "POP" | "REPLACE";
export type BackAction = "dismiss" | "back" | "exit";

export function nextHistoryDepth(depth: number, type: HistoryNav): number {
  if (type === "PUSH") return depth + 1;
  if (type === "POP") return Math.max(0, depth - 1);
  return depth;
}

/** Close a dialog first, then walk in-app history, then leave the app. */
export function decideBackAction(input: { dialogOpen: boolean; historyDepth: number }): BackAction {
  if (input.dialogOpen) return "dismiss";
  if (input.historyDepth > 0) return "back";
  return "exit";
}

/** The second back press at the root, within the window, exits. */
export function nextExitArm(now: number, armedAt: number, windowMs = 2000): { exit: boolean; armedAt: number } {
  if (armedAt > 0 && now - armedAt < windowMs) return { exit: true, armedAt };
  return { exit: false, armedAt: now };
}
