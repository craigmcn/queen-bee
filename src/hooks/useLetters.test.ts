import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useLetters } from "./useLetters";

describe("useLetters", () => {
  it("replaces the center with the newly typed letter", () => {
    const { result } = renderHook(() => useLetters());
    act(() => result.current.updateCenter("a"));
    // Typed before the current letter, as well as after it.
    act(() => result.current.updateCenter("ba"));
    expect(result.current.center).toBe("b");
    act(() => result.current.updateCenter("bc"));
    expect(result.current.center).toBe("c");
  });

  it("keeps the center when the same letter is typed again", () => {
    const { result } = renderHook(() => useLetters());
    act(() => result.current.updateCenter("a"));
    act(() => result.current.updateCenter("aa"));
    expect(result.current.center).toBe("a");
  });

  it("removes a new center letter from the outer letters", () => {
    const { result } = renderHook(() => useLetters());
    act(() => result.current.pasteOuter(0, "abcdef"));
    act(() => result.current.updateCenter("c"));
    expect(result.current.outerSlots).toEqual(["a", "b", "", "d", "e", "f"]);
  });

  it("rejects the center letter in an outer field", () => {
    const { result } = renderHook(() => useLetters());
    act(() => result.current.updateCenter("t"));
    act(() => result.current.updateOuter(0, "a"));
    act(() => result.current.updateOuter(0, "at"));
    expect(result.current.outer).toBe("a");
  });

  it("ignores a non-letter typed into a filled field", () => {
    const { result } = renderHook(() => useLetters());
    act(() => result.current.updateOuter(0, "a"));
    act(() => result.current.updateOuter(0, "a1"));
    expect(result.current.outerSlots[0]).toBe("a");
  });

  it("keeps every letter of a paste over a field holding one of them", () => {
    const { result } = renderHook(() => useLetters());
    act(() => result.current.pasteOuter(0, "acreln"));
    act(() => result.current.pasteOuter(0, "acreln"));
    expect(result.current.outer).toBe("acreln");
    act(() => result.current.updateCenter("p"));
    act(() => result.current.pasteCenter("KNPCAED"));
    expect(result.current.center).toBe("k");
    expect(result.current.outer).toBe("npcaed");
  });

  it("spreads a paste from the field it lands in, keeping earlier letters", () => {
    const { result } = renderHook(() => useLetters());
    act(() => result.current.updateOuter(0, "a"));
    act(() => result.current.pasteOuter(2, "b, c, a, d, e"));
    // "a" moves from the first field to where the paste put it.
    expect(result.current.outerSlots).toEqual(["", "", "b", "c", "a", "d"]);
  });

  it("clears both fields", () => {
    const { result } = renderHook(() => useLetters());
    act(() => result.current.updateCenter("t"));
    act(() => result.current.pasteOuter(0, "acreln"));
    act(() => result.current.clear());
    expect(result.current.center).toBe("");
    expect(result.current.outer).toBe("");
  });
});
