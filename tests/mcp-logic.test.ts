import { describe, expect, test } from "bun:test";
import { clampLimit, completionUpdate, dueDateToTimestamp, matchMember, pickWorkspace, sortForList } from "../src/lib/mcp/logic";
import { oauthReturnPath } from "../src/lib/oauth-return-path";

describe("connector rules", () => {
  test("limit defaults to 50 and never exceeds 100", () => {
    expect(clampLimit()).toBe(50);
    expect(clampLimit(500)).toBe(100);
    expect(clampLimit(20)).toBe(20);
  });
  test("open items come first, then the app's order", () => {
    const rows = [
      { id: "a", completed: true, order: 0 },
      { id: "b", completed: false, order: 2 },
      { id: "c", completed: false, order: 1 },
    ];
    expect(sortForList(rows).map((r) => r.id)).toEqual(["c", "b", "a"]);
  });
  test("adds go to the default workspace unless another one the caller belongs to is named", () => {
    expect(pickWorkspace(["new", "home"], "home")).toEqual({ ok: true, workspaceId: "home" });
    expect(pickWorkspace(["new", "home"], "home", "new")).toEqual({ ok: true, workspaceId: "new" });
    expect(pickWorkspace(["new", "home"], null)).toEqual({ ok: true, workspaceId: "new" });
    expect(pickWorkspace(["home"], "home", "someone-elses")).toEqual({ ok: false, reason: "not_a_member" });
    expect(pickWorkspace(["home"], "left-this-one")).toEqual({ ok: true, workspaceId: "home" });
  });
  test("a name is matched to one member and never guessed", () => {
    const members = [{ id: "1", name: "Cat Deleon" }, { id: "2", name: "Sam Rivera" }, { id: "3", name: "Sam Lee" }];
    expect(matchMember(" cat ", members)).toEqual({ ok: true, member: members[0] });
    expect(matchMember("sam lee", members)).toEqual({ ok: true, member: members[2] });
    expect(matchMember("Sam", members)).toMatchObject({ ok: false, reason: "ambiguous" });
    expect(matchMember("Alex", members)).toEqual({ ok: false, reason: "none", names: ["Cat Deleon", "Sam Rivera", "Sam Lee"] });
  });
  test("completing a finished item changes nothing", () => {
    expect(completionUpdate({ completed: true }, "2026-12-15T00:00:00.000Z")).toBeNull();
    expect(completionUpdate({ completed: false }, "2026-12-15T00:00:00.000Z")).toEqual({ completed: true, completed_at: "2026-12-15T00:00:00.000Z" });
  });
  test("due dates must be real YYYY-MM-DD dates", () => {
    expect(dueDateToTimestamp("2026-12-24")).toBe("2026-12-24T12:00:00.000Z");
    expect(dueDateToTimestamp("2026-02-30")).toBeNull();
    expect(dueDateToTimestamp("tomorrow")).toBeNull();
  });
  test("sign-in can only return to a path on this site", () => {
    expect(oauthReturnPath("/.lovable/oauth/consent?authorization_id=abc")).toBe("/.lovable/oauth/consent?authorization_id=abc");
    expect(oauthReturnPath("//evil.example")).toBe("/");
    expect(oauthReturnPath("/\\evil.example/")).toBe("/");
    expect(oauthReturnPath("https://evil.example")).toBe("/");
  });
});
