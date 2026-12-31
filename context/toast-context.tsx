import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, MiniPlayerHeight, Palette, Radius } from '@/constants/theme';

type ToastContextValue = {
  show: (message: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<string | null>(null);
  const bottom =
    Platform.OS === 'ios'
      ? BottomTabInset + Math.max(insets.bottom - 8, 0) + MiniPlayerHeight + 40
      : 108;

  const show = useCallback((next: string) => {
    setMessage(next);
    setTimeout(() => setMessage((current) => (current === next ? null : current)), 2400);
  }, []);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {message ? (
        <View style={[styles.wrap, { bottom }]} pointerEvents="box-none">
          <Pressable onPress={() => setMessage(null)} style={styles.toast}>
            <ThemedText type="smallBold">{message}</ThemedText>
          </Pressable>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 108,
    alignItems: 'center',
  },
  toast: {
    backgroundColor: Palette.surfaceRaised,
    borderRadius: Radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Palette.line,
  },
});
