import { useEffect, useState, type ReactNode } from 'react';
import { Animated } from 'react-native';

export function FadeIn({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const [opacity] = useState(() => new Animated.Value(0));
  const [translate] = useState(() => new Animated.Value(10));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 320, delay, useNativeDriver: true }),
      Animated.timing(translate, { toValue: 0, duration: 320, delay, useNativeDriver: true }),
    ]).start();
  }, [delay, opacity, translate]);

  return <Animated.View style={{ opacity, transform: [{ translateY: translate }] }}>{children}</Animated.View>;
}
