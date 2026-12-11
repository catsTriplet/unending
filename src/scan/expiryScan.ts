import { dateFromParts } from "@/domain/date";

export type DateCandidate = { date: string; kind: "expiry" | "bestBefore" | "unknown"; source: string };

const datePattern = /(?<![0-9A-Za-z])((?:19|20)\d{2})(?:[./\-年]\s*(\d{1,2})\s*[./\-月]\s*(\d{1,2})日?|(\d{2})(\d{2}))(?![0-9A-Za-z])/g;
const labelPattern = /(?:有效期至?|到期(?:日期|日)?|失效(?:日期|日)?|保质期至|\bUSE\s*BY\b|\bEXP(?:IRY|IRATION)?\b\.?|最佳(?:食用)?(?:期|日期|前)|此日期前最佳|\bBEST\s*BEFORE\b|\bBBE\b|生产(?:日期|日|时间)?|制造(?:日期|日)?|灌装(?:日期|日)?|包装日期|\bMFG\b|\bMFD\b|\bPROD(?:UCTION)?(?:\s*DATE)?\b|批(?:号|次)|\bLOT\b|\bBATCH\b)/gi;

function labelKind(label: string): DateCandidate["kind"] | "ignore" {
  if (/生产|制造|灌装|包装日期|MFG|MFD|PROD|批|LOT|BATCH/i.test(label)) return "ignore";
  if (/最佳|BEST|BBE/i.test(label)) return "bestBefore";
  return "expiry";
}

export function scanExpiry(text: string): { candidates: DateCandidate[]; selected: string | null } {
  const candidates: DateCandidate[] = [];
  const excluded = new Set<string>();
  let carriedLabel: string | undefined;
  for (const line of text.normalize("NFKC").split(/\r?\n/)) {
    const labels = [...line.matchAll(labelPattern)];
    const dates = [...line.matchAll(datePattern)];
    for (const [i, match] of dates.entries()) {
      const { iso } = dateFromParts(match[1], match[2] ?? match[4], match[3] ?? match[5]);
      if (!iso) continue;
      const index = match.index;
      const previousEnd = i > 0 ? dates[i - 1].index + dates[i - 1][0].length : 0;
      const labelMatch = labels.filter((l) => l.index >= previousEnd && l.index + l[0].length <= index).at(-1);
      const gap = labelMatch ? line.slice(labelMatch.index + labelMatch[0].length, index) : "";
      const label = labelMatch && /^[\s:：=().\[\]【】-]*$/.test(gap) ? labelMatch[0]
        : i === 0 && labels.length === 0 && line.slice(0, index).trim() === "" ? carriedLabel : undefined;
      const kind = label ? labelKind(label) : "unknown";
      if (kind === "ignore") excluded.add(iso);
      else candidates.push({ date: iso, kind, source: line.trim().slice(0, 100) });
    }
    carriedLabel = dates.length === 0 && labels.length === 1
      && line.slice(0, labels[0].index).trim() === ""
      && /^[\s:：=().\[\]【】-]*$/.test(line.slice(labels[0].index + labels[0][0].length))
      ? labels[0][0] : undefined;
  }
  const output = new Map<string, DateCandidate>();
  for (const candidate of candidates) {
    if (candidate.kind === "unknown" && excluded.has(candidate.date)) continue;
    if (!output.has(candidate.date) || output.get(candidate.date)?.kind === "unknown") output.set(candidate.date, candidate);
  }
  const all = [...output.values()].sort((a, b) => Number(a.kind === "unknown") - Number(b.kind === "unknown"));
  return { candidates: all.slice(0, 6), selected: all.length === 1 && all[0].kind === "expiry" ? all[0].date : null };
}
