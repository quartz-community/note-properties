import { setUpMaxValueHeight } from "./maxValueHeight";

const STORAGE_KEY = "note-properties-collapsed";

function init(root: Document | Element = document) {
  const details = root.querySelector<HTMLDetailsElement>("details.note-properties");
  if (!details) return;

  // Obsidian marks a collapsed block with `is-collapsed`; themes style that.
  const sync = () => details.classList.toggle("is-collapsed", !details.open);

  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved !== null) {
    const isCollapsed = saved === "true";
    details.open = !isCollapsed;
  }
  sync();

  const toggleHandler = () => {
    sync();
    localStorage.setItem(STORAGE_KEY, String(!details.open));
  };

  details.addEventListener("toggle", toggleHandler);
  const cleanUpMaxValueHeight = setUpMaxValueHeight(details);

  if (typeof window !== "undefined" && window.addCleanup) {
    window.addCleanup(() => {
      details.removeEventListener("toggle", toggleHandler);
      cleanUpMaxValueHeight();
    });
  }
}

document.addEventListener("nav", () => {
  init();
});
document.addEventListener("render", () => {
  init();
});
// A popover preview (Quartz 5.6+) shows another note's properties view: apply the reader's
// collapsed state and the value heights to that one too.
document.addEventListener("popover", (event) => {
  const element = (event as CustomEvent<{ element?: HTMLElement }>).detail?.element;
  if (element) init(element);
});
