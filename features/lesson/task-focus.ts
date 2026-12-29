/** A late save, hint or answer must not take focus back from a menu. */
export function focusTaskControl(control: HTMLElement | null) {
  if (
    !control ||
    control.ownerDocument?.querySelector(
      '.lesson .topic-options, .lesson .lesson-controls details[open], .lesson .adult-check[open], [role="dialog"], dialog[open]',
    )
  )
    return;
  control.focus({ preventScroll: true });
}
