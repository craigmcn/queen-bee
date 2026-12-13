import { useRef, useState } from "react";
import { OUTER_LETTER_COUNT, sanitizeLetters } from "../lib/spellingBee";

const EMPTY_SLOTS: readonly string[] = Array(OUTER_LETTER_COUNT).fill("");

// Writes letters into consecutive slots from `start`. A letter already in
// another slot moves rather than appearing twice. Returns the slot after the
// last one written.
function fillSlots(
  slots: readonly string[],
  start: number,
  letters: string,
): [string[], number] {
  const next = [...slots];
  let index = start;
  for (const letter of letters) {
    if (index >= OUTER_LETTER_COUNT) break;
    next.forEach((slot, i) => {
      if (slot === letter) next[i] = "";
    });
    next[index++] = letter;
  }
  return [next, index];
}

// The letters added to a field's value. One means typing; more means a paste
// (or keyboard suggestion) to spread across the following fields.
function newLetters(value: string, current: string) {
  const typed = sanitizeLetters(value);
  // Retyping the current letter leaves nothing new, so keep it.
  return typed.replace(current, "") || typed;
}

/**
 * The puzzle letters, kept valid as they're typed or pasted. Outer letters
 * live in one field each, so mobile keyboards have no word to autocorrect.
 */
export function useLetters() {
  const [center, setCenter] = useState("");
  const [outerSlots, setOuterSlots] = useState<readonly string[]>(EMPTY_SLOTS);
  const centerInput = useRef<HTMLInputElement>(null);
  const outerInputs = useRef<Array<HTMLInputElement | null>>([]);

  const focusOuter = (index: number) =>
    outerInputs.current[Math.min(index, OUTER_LETTER_COUNT - 1)]?.focus();

  // The center letter can't also be an outer letter, so entering it removes
  // it from the outer slots. A paste of several letters fills them too.
  const updateCenter = (value: string) => {
    const [letter = "", ...rest] = newLetters(value, center);
    setCenter(letter);
    const others = outerSlots.map((slot) => (slot === letter ? "" : slot));
    const [next, end] = fillSlots(others, 0, rest.join(""));
    setOuterSlots(next);
    // Move on once there's a letter, but not on Backspace, so the user can
    // clear and retype the center without being pulled away.
    if (letter) focusOuter(rest.length ? end : 0);
  };

  // No maxLength on the fields: it counts characters, so a pasted
  // "K, N, C, A, E, D" would be cut off before separators are stripped.
  const updateOuter = (index: number, value: string) => {
    const letters = newLetters(value, outerSlots[index]).replace(center, "");
    if (!letters && value) return; // only the center letter was typed
    const [next, end] = letters
      ? fillSlots(outerSlots, index, letters)
      : [outerSlots.map((slot, i) => (i === index ? "" : slot)), index];
    setOuterSlots(next);
    if (letters) focusOuter(end);
  };

  // Backspace in an empty field steps back, so mistakes can be erased in a
  // run, as in a single field.
  const backspaceOuter = (index: number) => {
    if (outerSlots[index]) return;
    if (index === 0) centerInput.current?.focus();
    else focusOuter(index - 1);
  };

  // Back to the start, so the next puzzle can be typed straight through.
  const clear = () => {
    setCenter("");
    setOuterSlots(EMPTY_SLOTS);
    centerInput.current?.focus();
  };

  return {
    center,
    outer: outerSlots.join(""),
    outerSlots,
    updateCenter,
    updateOuter,
    backspaceOuter,
    clear,
    centerInput,
    outerInputs,
  };
}
