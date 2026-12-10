import { useEffect, useRef } from "react";

// Overlays (page drawer, issue panel, modals, command palette) can stack. One Escape should close only the topmost,
// so every mounted overlay registers on a shared stack and a single window listener calls the last one.
const stack: Array<() => void> = [];
let bound = false;
function onKey(e: KeyboardEvent) {
  if (e.key === "Escape" && stack.length) stack[stack.length - 1]();
}

export function useEscape(handler: () => void, active = true) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return;
    const fn = () => ref.current();
    stack.push(fn);
    if (!bound) { window.addEventListener("keydown", onKey); bound = true; }
    return () => { const i = stack.lastIndexOf(fn); if (i >= 0) stack.splice(i, 1); };
  }, [active]);
}
