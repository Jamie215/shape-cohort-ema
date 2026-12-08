import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ShapeEmaApp, ShapeEmaProps } from './App';

/**
 * Show the app inside an element of the host page.
 *
 *   const unmount = mountShapeEma(document.getElementById('ema'), { api });
 *
 * Returns a function that removes the app again (call it when the host
 * navigates away, if its page stays loaded).
 */
export function mountShapeEma(
  element: HTMLElement,
  options: ShapeEmaProps,
): () => void {
  const root = createRoot(element);
  root.render(
    <StrictMode>
      <ShapeEmaApp {...options} />
    </StrictMode>,
  );
  return () => root.unmount();
}
