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

// The letter typed into a field, wherever the cursor was. Empty when nothing
// new was typed (a digit, or Backspace), so the caller can tell those apart.
function typedLetter(value: string, current: string) {
  const letters = value.toLowerCase().replace(/[^a-z]/g, "");
  if (letters.length <= current.length)
    return letters === current ? "" : letters;
  // Retyping the current letter leaves nothing new, so keep it.
  return letters.replace(current, "").slice(-1) || current;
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
  // it from the outer slots. Extra letters (a paste) fill them from the start.
  const setCenterLetters = (letters: string) => {
    const [letter = "", ...rest] = letters;
    setCenter(letter);
    const others = outerSlots.map((slot) => (slot === letter ? "" : slot));
    const [next, end] = fillSlots(others, 0, rest.join(""));
    setOuterSlots(next);
    // Move on once there's a letter, but not on Backspace, so the user can
    // clear and retype the center without being pulled away.
    if (letter) focusOuter(rest.length ? end : 0);
  };

  const setOuterLetters = (index: number, letters: string) => {
    const [next, end] = fillSlots(
      outerSlots,
      index,
      letters.replace(center, ""),
    );
    setOuterSlots(next);
    focusOuter(end);
  };

  const updateCenter = (value: string) => {
    if (!value) return setCenterLetters("");
    const letter = typedLetter(value, center);
    if (letter) setCenterLetters(letter);
  };

  const updateOuter = (index: number, value: string) => {
    const letter = typedLetter(value, outerSlots[index]);
    if (!value) {
      setOuterSlots(outerSlots.map((slot, i) => (i === index ? "" : slot)));
    } else if (letter && letter !== center) {
      setOuterLetters(index, letter);
    }
  };

  // A paste replaces the field rather than merging with its current letter,
  // which would drop that letter if the paste includes it. No maxLength
  // either: it would cut "K, N, C, A, E, D" off before separators go.
  const pasteCenter = (text: string) => setCenterLetters(sanitizeLetters(text));
  const pasteOuter = (index: number, text: string) =>
    setOuterLetters(index, sanitizeLetters(text));

  // Backspace in an empty field erases the one before and moves there, so a
  // run of Backspaces erases letters as in one field. Returns whether it acted,
  // so the caller can stop the browser deleting in the newly focused field.
  const backspaceOuter = (index: number) => {
    if (outerSlots[index]) return false;
    if (index === 0) {
      setCenterLetters("");
      centerInput.current?.focus();
    } else {
      setOuterSlots(outerSlots.map((slot, i) => (i === index - 1 ? "" : slot)));
      focusOuter(index - 1);
    }
    return true;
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
    pasteCenter,
    pasteOuter,
    backspaceOuter,
    clear,
    centerInput,
    outerInputs,
  };
}
