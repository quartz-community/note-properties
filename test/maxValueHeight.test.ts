import { describe, expect, it, vi } from "vitest";

vi.mock("../src/components/styles/noteProperties.scss", () => ({ default: "" }));
vi.mock("../src/components/scripts/noteProperties.inline", () => ({ default: "" }));

import NotePropertiesComponent, { maxValueHeightOf } from "../src/components/NoteProperties";
import { heightForLines, type LineBox } from "../src/components/scripts/maxValueHeight";

type VNode = { type: unknown; props: Record<string, unknown> & { children?: unknown } };

const fileData = {
  slug: "note",
  noteProperties: { properties: { tags: ["a", "b"] }, hideView: false },
};

/** The properties panel's root element (`<details class="note-properties …">`). */
function panel(options?: Parameters<typeof NotePropertiesComponent>[0]): VNode {
  const Component = NotePropertiesComponent(options);
  return Component({ fileData, allFiles: [fileData], cfg: { locale: "en-US" } } as never) as VNode;
}

describe("maxValueHeight", () => {
  it("is off by default: values take the room they need, as in Obsidian", () => {
    const root = panel();
    expect(String(root.props.class)).not.toContain("has-max-value-height");
    expect(root.props.style).toBeUndefined();
  });

  it("limits every value's height to the given CSS length", () => {
    const root = panel({ maxValueHeight: "6rem" });
    expect(String(root.props.class)).toContain("has-max-value-height");
    expect(root.props.style).toBe("--note-properties-max-value-height: 6rem");
    expect(root.props["data-max-value-lines"]).toBeUndefined();
  });

  it("reads a whole number as lines, measured in the browser (that many text lines until then)", () => {
    for (const option of [2, "2", " 2 "]) {
      const root = panel({ maxValueHeight: option });
      expect(String(root.props.class)).toContain("has-max-value-height");
      expect(root.props["data-max-value-lines"]).toBe(2);
      expect(root.props.style).toBe("--note-properties-max-value-height: calc(2 * 1lh)");
    }
  });

  it("accepts lines and CSS lengths with a unit", () => {
    expect(maxValueHeightOf(3)).toEqual({ lines: 3 });
    expect(maxValueHeightOf("1")).toEqual({ lines: 1 });
    for (const length of ["6rem", "120px", "4lh", "2.5em", ".5rem", " 8rem "]) {
      expect(maxValueHeightOf(length)).toEqual({ length: length.trim() });
    }
  });

  it("ignores anything else with a warning, so nothing reaches the style attribute", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const bad of [0, -2, 2.5, "2.5", "big", "6rem; color: red", "calc(1px)", "-4rem", true]) {
      expect(maxValueHeightOf(bad)).toBeUndefined();
    }
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("maxValueHeight"));
    const root = panel({ maxValueHeight: "6rem; color: red" });
    expect(root.props.style).toBeUndefined();
    warn.mockRestore();
  });

  it("treats an empty value as unset, without a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(maxValueHeightOf("")).toBeUndefined();
    expect(maxValueHeightOf(undefined)).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("heightForLines", () => {
  // tag pills: 4px top padding, 16px of text, 4px bottom padding; rows 30px apart
  const pill = (row: number): LineBox => ({
    top: 6 + row * 30 + 4,
    bottom: 6 + row * 30 + 20,
    pillBottom: 6 + row * 30 + 24,
  });

  it("counts rows of tags as lines and keeps the last row's pill padding", () => {
    const boxes = [pill(0), pill(0), pill(1), pill(1), pill(2)];
    expect(heightForLines(boxes, 1)).toBe(30);
    expect(heightForLines(boxes, 2)).toBe(60);
  });

  it("is undefined when the value has no more lines than the limit", () => {
    expect(heightForLines([pill(0), pill(1)], 2)).toBeUndefined();
    expect(heightForLines([], 1)).toBeUndefined();
  });

  it("counts the lines of a long tag that wraps inside its pill, cutting inside the pill", () => {
    // one pill holding three lines of text (top 10–58), then a short tag below it
    const wrapped = [10, 26, 42].map((top) => ({ top, bottom: top + 16, pillBottom: 62 }));
    const boxes = [...wrapped, { top: 70, bottom: 86, pillBottom: 90 }];
    expect(heightForLines(boxes, 2)).toBe(42);
    expect(heightForLines(boxes, 3)).toBe(62);
  });

  it("counts lines of plain text", () => {
    const text = [0, 1, 2, 3].map((i) => ({ top: 6 + i * 18, bottom: 6 + i * 18 + 18 }));
    expect(heightForLines(text, 2)).toBe(42);
  });

  it("keeps tags of different heights in one row", () => {
    const boxes = [
      { top: 10, bottom: 26, pillBottom: 30 },
      { top: 8, bottom: 28, pillBottom: 32 },
      { top: 40, bottom: 56, pillBottom: 60 },
    ];
    expect(heightForLines(boxes, 1)).toBe(32);
  });
});
