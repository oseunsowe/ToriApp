import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  title: string;
  body?: string;
  type: ToastType;
  duration?: number;
}

interface ToastProps {
  message: ToastMessage | null;
  onDismiss: (id: string) => void;
}

const Toast: React.FC<ToastProps> = ({ message, onDismiss }) => {
  const insets = useSafeAreaInsets();
  const [fadeAnim] = useState(new Animated.Value(0));

  const colors = {
    success: '#00C896',
    error: '#FF4444',
    info: '#007AFF',
    warning: '#FFA500',
  };

  const icons = {
    success: '✓',
    error: '✕',
    info: 'ⓘ',
    warning: '⚠',
  };

  useEffect(() => {
    if (!message) {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
      return;
    }

    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();

    const duration = message.duration ?? 3000;
    const timer = setTimeout(() => {
      onDismiss(message.id);
    }, duration);

    return () => clearTimeout(timer);
  }, [message, fadeAnim, onDismiss]);

  if (!message) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: fadeAnim,
          top: insets.top + 12,
        },
      ]}
    >
      <View style={[styles.toast, { borderLeftColor: colors[message.type] }]}>
        <Text style={[styles.icon, { color: colors[message.type] }]}>
          {icons[message.type]}
        </Text>
        <View style={styles.content}>
          <Text style={styles.title}>{message.title}</Text>
          {message.body && <Text style={styles.body}>{message.body}</Text>}
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderLeftWidth: 4,
    padding: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  icon: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 2,
  },
  content: {
    flex: 1,
  },
  title: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  body: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#AAAAAA',
    lineHeight: 16,
  },
});

export default Toast;
