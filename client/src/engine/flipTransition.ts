import type { TileRect } from '../types/collage.types';

export function captureElementRect(el: HTMLElement | null): TileRect | null {
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
}

export function playExpandAnimation(
  overlayEl: HTMLElement,
  originRect: TileRect,
  durationMs = 360,
): Animation {
  const targetRect = overlayEl.getBoundingClientRect();
  const deltaX = originRect.left - targetRect.left;
  const deltaY = originRect.top - targetRect.top;
  const scaleX = originRect.width / targetRect.width;
  const scaleY = originRect.height / targetRect.height;

  return overlayEl.animate(
    [
      {
        transformOrigin: 'top left',
        transform: `translate(${deltaX}px, ${deltaY}px) scale(${scaleX}, ${scaleY})`,
        borderRadius: '12px',
      },
      {
        transformOrigin: 'top left',
        transform: 'translate(0, 0) scale(1, 1)',
        borderRadius: '0',
      },
    ],
    { duration: durationMs, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' },
  );
}

export function playCollapseAnimation(
  overlayEl: HTMLElement,
  currentTileEl: HTMLElement | null,
  fallbackRect: TileRect,
  durationMs = 300,
): Animation {
  const destRect = captureElementRect(currentTileEl) ?? fallbackRect;
  const currentRect = overlayEl.getBoundingClientRect();
  const deltaX = destRect.left - currentRect.left;
  const deltaY = destRect.top - currentRect.top;
  const scaleX = destRect.width / currentRect.width;
  const scaleY = destRect.height / currentRect.height;

  return overlayEl.animate(
    [
      { transformOrigin: 'top left', transform: 'translate(0, 0) scale(1, 1)', opacity: 1 },
      {
        transformOrigin: 'top left',
        transform: `translate(${deltaX}px, ${deltaY}px) scale(${scaleX}, ${scaleY})`,
        opacity: 0.85,
      },
    ],
    { duration: durationMs, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
  );
}
