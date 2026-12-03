// Pure geometry for placing a definition window next to the window that was clicked.
// All values are in canvas coordinates (pixels).
//
//   srcRight   right edge of the clicked window
//   srcTop     top of the clicked window
//   symTop     top of the clicked symbol
//   bodyOffset distance from the new window's top to the top of its scrolling body (title bar + borders)
//   declTop    top of the declaration measured from the top of the body's scrollable content
//   maxScroll  largest possible scrollTop of the new window's body
//   gap        horizontal gap between the windows
//
// Returns { left, top, scrollTop, extraBottom } such that  top + bodyOffset + declTop - scrollTop === symTop.
// `extraBottom` is blank space the body needs below its content ("scroll past the end") when the declaration is so
// close to the end of the file that it could not otherwise be scrolled up to the symbol's height.
export const GAP = 25;

export function computePlacement({ srcRight, srcTop, symTop, bodyOffset, declTop, maxScroll, gap = GAP }) {
  const left = srcRight + gap;
  // Prefer the same top as the clicked window and scroll the body to line the declaration up.
  const wanted = srcTop + bodyOffset + declTop - symTop;
  if (wanted < 0) {
    // Declaration is too close to the file start to scroll far enough: move the window down instead.
    return { left, top: symTop - bodyOffset - declTop, scrollTop: 0, extraBottom: 0 };
  }
  return { left, top: srcTop, scrollTop: wanted, extraBottom: Math.max(0, wanted - maxScroll) };
}
