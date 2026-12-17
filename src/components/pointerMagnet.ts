/*
  The contract between the global PointerEffects layer and controls it can pull.

  PointerEffects owns the `translate` CSS property of controls while the pointer is nearby.
  A control that is being dragged (or is settling back) pauses that pull with
  `pausePointerMagnet`; the caller is then responsible for clearing any leftover offset with
  `clearPointerMagnetOffset` before it takes over the element's transform.
*/

export const POINTER_CONTROLS =
  'a[href]:not(.hc-card), button:enabled, [cmdk-item]';
export const POINTER_MAGNET_PAUSED_ATTR = 'data-pointer-magnet-paused';

export function pausePointerMagnet(element: Element | null, paused: boolean): void {
  element?.toggleAttribute(POINTER_MAGNET_PAUSED_ATTR, paused);
}

export function isPointerMagnetPaused(element: Element): boolean {
  return element.hasAttribute(POINTER_MAGNET_PAUSED_ATTR);
}

export function clearPointerMagnetOffset(element: Element): void {
  (element as HTMLElement).style.removeProperty('translate');
}

export function setPointerMagnetOffset(element: Element, x: number, y: number): void {
  (element as HTMLElement).style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
}

export function getPointerMagnetOffset(element: Element): { x: number; y: number } {
  const [x, y] = getComputedStyle(element).translate.split(' ').map(parseFloat);
  return { x: x || 0, y: y || 0 };
}
