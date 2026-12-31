import { useRef, type MouseEvent } from 'react';

/**
 * Closes an overlay on a click next to it. Only when the press began there too: selecting text
 * inside and letting go outside also ends in a click on the backdrop.
 */
export function useBackdropClick(onClose: () => void) {
  const pressed = useRef(false);
  return {
    onMouseDown: (event: MouseEvent) => {
      pressed.current = event.target === event.currentTarget;
    },
    onClick: (event: MouseEvent) => {
      if (pressed.current && event.target === event.currentTarget) onClose();
    },
  };
}
