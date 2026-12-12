// Static markup is keyboard accessible before initialization and with JS disabled.
export function installNoteScroll(): void {
  document.addEventListener('DOMContentLoaded', () => {
    const regions = document.querySelectorAll<HTMLElement>('.prose pre, .prose .table-scroll');
    const update = () => {
      for (const region of regions) {
        if (region.scrollWidth > region.clientWidth) region.tabIndex = 0;
        else region.removeAttribute('tabindex');
      }
    };
    const observer = new ResizeObserver(update);
    for (const region of regions) {
      observer.observe(region);
      const table = region.firstElementChild;
      if (table instanceof HTMLTableElement) observer.observe(table);
    }
    update();
  });
}
