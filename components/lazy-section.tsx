import { type ReactNode } from 'react';
import { View } from 'react-native';

export function LazySection({ children }: { children: ReactNode; minHeight?: number }) {
  return <View>{children}</View>;
}
