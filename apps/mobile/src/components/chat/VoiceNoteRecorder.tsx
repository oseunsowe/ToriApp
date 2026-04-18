/**
 * VoiceNoteRecorder — hold-to-record, slide-to-cancel, lock-to-continue
 *
 * Usage:
 *   <VoiceNoteRecorder onSend={(uri, durationMs) => …} onCancel={() => …} />
 *
 * The parent renders this in the message-input area. It becomes visible when
 * the user long-presses the mic button.
 */
import { useRef, useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, PanResponder, Animated, Platform,
} from 'react-native';
import { Audio } from 'expo-av';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Props {
  onSend: (uri: string, durationMs: number, waveform: number[]) => void;
  onCancel: () => void;
  onRecordingStart?: () => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const CANCEL_THRESHOLD = -80;  // slide left px to cancel
const LOCK_THRESHOLD   = -80;  // slide up px to lock (continue hands-free)
const MAX_DURATION_MS  = 5 * 60 * 1000; // 5 minutes

// ─── Component ────────────────────────────────────────────────────────────────

export function VoiceNoteRecorder({ onSend, onCancel, onRecordingStart }: Props) {
  const [phase, setPhase] = useState<'idle' | 'recording' | 'locked' | 'cancelled'>('idle');
  const [durationMs, setDurationMs] = useState(0);
  const [waveform, setWaveform] = useState<number[]>([]);

  const recording = useRef<Audio.Recording | null>(null);
  const startTime = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const slideX = useRef(new Animated.Value(0)).current;
  const slideY = useRef(new Animated.Value(0)).current;
  const lockOpacity = useRef(new Animated.Value(0)).current;

  // ─── Start recording ───────────────────────────────────────────────────────

  const startRecording = useCallback(async () => {
    try {
      const { granted } = await Audio.requestPermissionsAsync();
      if (!granted) { onCancel(); return; }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const rec = new Audio.Recording();
      await rec.prepareToRecordAsync({
        ...Audio.RecordingOptionsPresets.HIGH_QUALITY,
        android: {
          ...Audio.RecordingOptionsPresets.HIGH_QUALITY.android,
          extension: '.m4a',
          outputFormat: Audio.AndroidOutputFormat.MPEG_4,
          audioEncoder: Audio.AndroidAudioEncoder.AAC,
        },
        ios: {
          ...Audio.RecordingOptionsPresets.HIGH_QUALITY.ios,
          extension: '.m4a',
          outputFormat: Audio.IOSOutputFormat.MPEG4AAC,
        },
      });

      rec.setOnRecordingStatusUpdate((status) => {
        if (!status.isRecording) return;
        const meter = status.metering ?? -60;
        // Normalise dBFS (-60 → 0) to 0–1
        const normalised = Math.max(0, Math.min(1, (meter + 60) / 60));
        setWaveform((prev) => [...prev.slice(-59), normalised]); // keep last 60 bars
      });
      await rec.startAsync();

      recording.current = rec;
      startTime.current = Date.now();
      setPhase('recording');
      onRecordingStart?.();

      timerRef.current = setInterval(() => {
        const elapsed = Date.now() - startTime.current;
        setDurationMs(elapsed);
        if (elapsed >= MAX_DURATION_MS) stopAndSend();
      }, 100);
    } catch (e) {
      console.warn('[VoiceNote] start failed', e);
      onCancel();
    }
  }, [onCancel, onRecordingStart]);

  // ─── Stop & send ───────────────────────────────────────────────────────────

  const stopAndSend = useCallback(async () => {
    if (!recording.current) return;
    clearInterval(timerRef.current!);
    try {
      await recording.current.stopAndUnloadAsync();
      const uri = recording.current.getURI();
      const duration = Date.now() - startTime.current;
      recording.current = null;
      setPhase('idle');
      if (uri) onSend(uri, duration, waveform);
      else onCancel();
    } catch (e) {
      console.warn('[VoiceNote] stop failed', e);
      onCancel();
    }
  }, [onCancel, onSend, waveform]);

  // ─── Cancel ────────────────────────────────────────────────────────────────

  const cancelRecording = useCallback(async () => {
    if (!recording.current) return;
    clearInterval(timerRef.current!);
    try {
      await recording.current.stopAndUnloadAsync();
    } catch { /* ignore */ }
    recording.current = null;
    setPhase('cancelled');
    setTimeout(() => setPhase('idle'), 400);
    onCancel();
  }, [onCancel]);

  // ─── PanResponder — handles hold + slide ───────────────────────────────────

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,

      onPanResponderGrant: () => {
        startRecording();
        Animated.timing(lockOpacity, { toValue: 1, duration: 200, useNativeDriver: true }).start();
      },

      onPanResponderMove: (_, g) => {
        slideX.setValue(Math.min(0, g.dx));
        slideY.setValue(Math.min(0, g.dy));

        if (g.dx < CANCEL_THRESHOLD) {
          setPhase((prev) => prev !== 'cancelled' ? 'recording' : prev);
        }
        if (g.dy < LOCK_THRESHOLD) {
          setPhase('locked');
        }
      },

      onPanResponderRelease: (_, g) => {
        Animated.timing(lockOpacity, { toValue: 0, duration: 200, useNativeDriver: true }).start();
        slideX.setValue(0);
        slideY.setValue(0);

        if (g.dx < CANCEL_THRESHOLD) {
          cancelRecording();
        } else if (g.dy < LOCK_THRESHOLD) {
          // Locked — don't stop yet; user taps send button
          setPhase('locked');
        } else {
          stopAndSend();
        }
      },

      onPanResponderTerminate: () => {
        cancelRecording();
      },
    })
  ).current;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearInterval(timerRef.current!);
      recording.current?.stopAndUnloadAsync().catch(() => {});
    };
  }, []);

  if (phase === 'idle') return null;

  const mm = String(Math.floor(durationMs / 60000)).padStart(2, '0');
  const ss = String(Math.floor((durationMs % 60000) / 1000)).padStart(2, '0');
  const timeStr = `${mm}:${ss}`;

  return (
    <View style={styles.container}>
      {/* Waveform bars */}
      <View style={styles.waveformRow}>
        {waveform.slice(-30).map((amp, i) => (
          <View
            key={i}
            style={[
              styles.bar,
              { height: Math.max(4, amp * 32) },
            ]}
          />
        ))}
      </View>

      {/* Timer + slide-to-cancel hint */}
      <View style={styles.infoRow}>
        <View style={styles.recDot} />
        <Text style={styles.timer}>{timeStr}</Text>

        {phase !== 'locked' && (
          <Animated.View style={[styles.slideHint, { transform: [{ translateX: slideX }] }]}>
            <Text style={styles.slideHintText}>‹ Slide to cancel</Text>
          </Animated.View>
        )}

        {phase === 'locked' && (
          <Text style={styles.lockedText}>🔒 Recording locked</Text>
        )}
      </View>

      {/* Locked mode: explicit send / trash buttons */}
      {phase === 'locked' && (
        <View style={styles.lockedActions}>
          <Text style={styles.trashBtn} onPress={cancelRecording}>🗑️</Text>
          <Text style={styles.sendBtn} onPress={stopAndSend}>▶ Send</Text>
        </View>
      )}

      {/* Mic button — only shown in hold mode (locked has its own send) */}
      {phase === 'recording' && (
        <Animated.View
          {...pan.panHandlers}
          style={[styles.micBtn, { transform: [{ translateX: slideX }, { translateY: slideY }] }]}
        >
          <Text style={styles.micIcon}>🎙️</Text>
        </Animated.View>
      )}

      {/* Lock icon that appears above mic when sliding up */}
      <Animated.View style={[styles.lockHint, { opacity: lockOpacity }]}>
        <Text style={styles.lockIcon}>🔒</Text>
      </Animated.View>
    </View>
  );
}

// ─── Mic trigger — exported separately for use in the chat input bar ──────────

/**
 * MicButton — the hold-to-record trigger.
 * Renders as a simple pressable mic icon. The parent mounts VoiceNoteRecorder
 * when recording begins.
 */
export function MicButton({ onHoldStart }: { onHoldStart: () => void }) {
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => onHoldStart(),
    })
  ).current;

  return (
    <View {...pan.panHandlers} style={styles.micTrigger}>
      <Text style={styles.micTriggerIcon}>🎙️</Text>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#0D0D0D',
    borderTopWidth: 0.5,
    borderTopColor: '#2A2A2A',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  waveformRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 36,
  },
  bar: {
    width: 3,
    backgroundColor: '#00C896',
    borderRadius: 1.5,
  },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF4444',
  },
  timer: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'DMSans_500Medium',
    minWidth: 40,
  },
  slideHint: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  slideHintText: {
    color: '#555555',
    fontSize: 13,
    fontFamily: 'DMSans_400Regular',
  },
  lockedText: {
    color: '#00C896',
    fontSize: 13,
    fontFamily: 'DMSans_500Medium',
  },

  lockedActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  trashBtn: { fontSize: 22 },
  sendBtn: {
    color: '#0D0D0D',
    backgroundColor: '#00C896',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    fontSize: 14,
    fontFamily: 'Syne_700Bold',
    overflow: 'hidden',
  },

  micBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#00C896',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micIcon: { fontSize: 22 },

  lockHint: {
    position: 'absolute',
    bottom: 64,
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1A1A1A',
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockIcon: { fontSize: 18 },

  micTrigger: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
  },
  micTriggerIcon: { fontSize: 20 },
});
