import { describe, expect, test } from "bun:test";
import { endOfListOrder, parseQuickList } from "../src/lib/quick-add";

describe("quick add", () => {
  test("?list picks the list and defaults to to-dos", () => {
    expect(parseQuickList("shopping")).toBe("shopping");
    expect(parseQuickList("todo")).toBe("todo");
    expect(parseQuickList(null)).toBe("todo");
    expect(parseQuickList("notes")).toBe("todo");
  });
  test("new items go at the end of the list", () => {
    expect(endOfListOrder(7)).toBe(8);
    expect(endOfListOrder(null)).toBe(0);
  });
});
