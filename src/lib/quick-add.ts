// Rules for the quick-add page (/add), kept pure so they are testable.
export type QuickList = "todo" | "shopping";

/** ?list=shopping picks shopping; anything else, or nothing, is the to-do list. */
export function parseQuickList(value: string | null | undefined): QuickList {
  return value === "shopping" ? "shopping" : "todo";
}

/** New items go after the last one in that list. */
export function endOfListOrder(highestOrder: number | null | undefined): number {
  return typeof highestOrder === "number" ? highestOrder + 1 : 0;
}
