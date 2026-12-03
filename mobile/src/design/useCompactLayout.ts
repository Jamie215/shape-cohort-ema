import { useWindowDimensions } from 'react-native';

/** True on narrow screens or with large text, where rows should stack. */
export function useCompactLayout(): boolean {
  const { width, fontScale } = useWindowDimensions();
  return width < 360 || fontScale > 1.3;
}
