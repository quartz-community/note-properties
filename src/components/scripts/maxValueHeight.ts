/** A line of text in a property value, in px from the value's top edge. */
export interface LineBox {
  top: number;
  bottom: number;
  /** The bottom of the tag pill (or other pill) the line is in, if any. */
  pillBottom?: number;
}

/**
 * The height, from the value's top edge, that shows exactly `lines` lines of it: down to the
 * bottom of line `lines`, or of its pill when the pill ends on that line (so a row of tags keeps
 * its padding). Lines are what's on screen: a row of tags is one line, a long tag that wraps
 * inside its pill is several. Undefined when the value has no more lines than that.
 */
export function heightForLines(boxes: LineBox[], lines: number): number | undefined {
  const rows: LineBox[][] = [];
  for (const box of [...boxes].sort((a, b) => a.top - b.top)) {
    const row = rows[rows.length - 1];
    const rowBottom = row ? Math.max(...row.map((b) => b.bottom)) : -Infinity;
    // a box that starts above the row's bottom is on the same line (tags of different heights)
    if (row && box.top < rowBottom - 1) row.push(box);
    else rows.push([box]);
  }
  if (rows.length <= lines) return undefined;
  const nextTop = Math.min(...rows[lines]!.map((b) => b.top));
  return Math.max(
    ...rows[lines - 1]!.map((b) =>
      b.pillBottom !== undefined && b.pillBottom <= nextTop + 1 ? b.pillBottom : b.bottom,
    ),
  );
}

/** The value's lines of text, measured from the top of its content box. */
function lineBoxes(value: HTMLElement, style: CSSStyleDeclaration): LineBox[] {
  const origin =
    value.getBoundingClientRect().top +
    (parseFloat(style.borderTopWidth) || 0) +
    (parseFloat(style.paddingTop) || 0) -
    value.scrollTop;
  const boxes: LineBox[] = [];
  const range = document.createRange();
  const walker = document.createTreeWalker(value, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue;
    const pill = node.parentElement?.closest<HTMLElement>(".multi-select-pill");
    const pillBottom = pill ? pill.getBoundingClientRect().bottom - origin : undefined;
    range.selectNodeContents(node);
    for (const rect of Array.from(range.getClientRects())) {
      if (rect.height === 0) continue;
      boxes.push({ top: rect.top - origin, bottom: rect.bottom - origin, pillBottom });
    }
  }
  return boxes;
}

/** Limits `value` to `lines` lines (none when it has no more). */
function fitLines(value: HTMLElement, lines: number) {
  const style = getComputedStyle(value);
  // `max-height` holds the content box, or with `border-box` padding and borders as well
  const box =
    style.boxSizing === "border-box"
      ? ["paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"]
          .map((side) => parseFloat(style[side as "paddingTop"]) || 0)
          .reduce((a, b) => a + b, 0)
      : 0;
  // a scrollbar that appears or goes narrows or widens the value, which rewraps it: measure again
  for (let pass = 0; pass < 2; pass++) {
    const width = value.clientWidth;
    const height = heightForLines(lineBoxes(value, style), lines);
    value.style.maxHeight = height === undefined ? "none" : `${Math.ceil(height + box)}px`;
    if (value.clientWidth === width) break;
  }
}

/** Fades out the edges with more to scroll to (see `has-more-above`/`-below` in the styles). */
function updateFades(value: HTMLElement) {
  value.classList.toggle("has-more-above", value.scrollTop > 1);
  value.classList.toggle(
    "has-more-below",
    value.scrollHeight - value.clientHeight - value.scrollTop > 1,
  );
}

/**
 * `maxValueHeight`: fits each value to its number of lines (if it's one) and keeps the fades in
 * step with scrolling, resizing and opening the panel. Returns the cleanup.
 */
export function setUpMaxValueHeight(details: HTMLDetailsElement): () => void {
  if (!details.classList.contains("has-max-value-height")) return () => {};
  const values = Array.from(details.querySelectorAll<HTMLElement>(".note-properties-value"));
  const lines = Number(details.dataset.maxValueLines) || undefined;

  const refresh = () => {
    if (!details.open) return;
    for (const value of values) {
      if (lines) fitLines(value, lines);
      updateFades(value);
    }
  };
  const onScroll = (event: Event) => updateFades(event.currentTarget as HTMLElement);

  for (const value of values) value.addEventListener("scroll", onScroll, { passive: true });
  details.addEventListener("toggle", refresh);
  const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(refresh);
  observer?.observe(details);
  refresh();
  void document.fonts?.ready.then(refresh);

  return () => {
    for (const value of values) value.removeEventListener("scroll", onScroll);
    details.removeEventListener("toggle", refresh);
    observer?.disconnect();
  };
}
