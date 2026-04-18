/**
 * VoiceNotePlayer — audio playback with waveform scrubber
 *
 * Props:
 *   uri       — remote or local file URI
 *   waveform  — array of 0–1 amplitudes (up to 60 bars). If empty, bars render
 *               at random placeholder heights so the UI is never empty.
 *   duration  — total duration in ms (used before Sound is loaded)
 *   isMine    — true if the current user sent this message (inverts colours)
 */
import { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Audio, AVPlaybackStatus } from 'expo-av';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Props {
  uri: string;
  waveform?: number[];
  durationMs?: number;
  isMine?: boolean;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtMs(ms: number) {
  const totalSec = Math.floor(ms / 1000);
  const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/** Deterministic "random" placeholder heights seeded by index. */
function placeholderBars(count = 30): number[] {
  return Array.from({ length: count }, (_, i) =>
    0.2 + 0.6 * Math.abs(Math.sin(i * 0.9 + 1.2))
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export function VoiceNotePlayer({ uri, waveform, durationMs = 0, isMine = false }: Props) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'paused' | 'done'>('idle');
  const [positionMs, setPositionMs] = useState(0);
  const [totalMs, setTotalMs] = useState(durationMs);
  const sound = useRef<Audio.Sound | null>(null);

  const bars = waveform?.length ? waveform : placeholderBars();
  const progress = totalMs > 0 ? positionMs / totalMs : 0;
  const activeCount = Math.round(progress * bars.length);

  const GREEN = '#00C896';
  const INACTIVE = isMine ? '#FFFFFF40' : '#FFFFFF25';
  const ACTIVE = isMine ? '#FFFFFF' : GREEN;

  // ─── Load & play ──────────────────────────────────────────────────────────

  const play = useCallback(async () => {
    if (status === 'loading') return;

    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true, allowsRecordingIOS: false });

      if (sound.current) {
        // Resume
        await sound.current.playAsync();
        setStatus('playing');
        return;
      }

      setStatus('loading');
      const { sound: s } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: true },
        (st: AVPlaybackStatus) => {
          if (!st.isLoaded) return;
          setPositionMs(st.positionMillis);
          setTotalMs(st.durationMillis ?? durationMs);
          if (st.didJustFinish) {
            setStatus('done');
            setPositionMs(0);
          }
        }
      );
      sound.current = s;
      setStatus('playing');
    } catch (e) {
      console.warn('[VoiceNotePlayer] play failed', e);
      setStatus('idle');
    }
  }, [status, uri, durationMs]);

  const pause = useCallback(async () => {
    await sound.current?.pauseAsync();
    setStatus('paused');
  }, []);

  const replay = useCallback(async () => {
    await sound.current?.setPositionAsync(0);
    await sound.current?.playAsync();
    setStatus('playing');
  }, []);

  // ─── Scrub ────────────────────────────────────────────────────────────────

  const scrubTo = useCallback(async (barIndex: number) => {
    if (!sound.current || !totalMs) return;
    const ms = (barIndex / bars.length) * totalMs;
    await sound.current.setPositionAsync(ms);
    setPositionMs(ms);
  }, [bars.length, totalMs]);

  // ─── Cleanup ──────────────────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      sound.current?.unloadAsync().catch(() => {});
    };
  }, []);

  // ─── Render ───────────────────────────────────────────────────────────────

  const isPlaying = status === 'playing';
  const isDone = status === 'done';
  const isLoading = status === 'loading';

  return (
    <View style={styles.container}>
      {/* Play / Pause / Replay button */}
      <TouchableOpacity
        style={[styles.playBtn, isMine && styles.playBtnMine]}
        onPress={isPlaying ? pause : isDone ? replay : play}
        activeOpacity={0.7}
      >
        <Text style={[styles.playIcon, isMine && styles.playIconMine]}>
          {isLoading ? '…' : isPlaying ? '⏸' : isDone ? '↩' : '▶'}
        </Text>
      </TouchableOpacity>

      {/* Waveform + scrubber */}
      <View style={styles.waveformArea}>
        <View style={styles.barsRow}>
          {bars.map((amp, i) => (
            <TouchableOpacity key={i} onPress={() => scrubTo(i)} activeOpacity={0.6}>
              <View
                style={[
                  styles.bar,
                  {
                    height: Math.max(4, amp * 28),
                    backgroundColor: i < activeCount ? ACTIVE : INACTIVE,
                  },
                ]}
              />
            </TouchableOpacity>
          ))}
        </View>

        {/* Duration */}
        <Text style={[styles.timer, isMine && styles.timerMine]}>
          {isPlaying || status === 'paused'
            ? fmtMs(positionMs)
            : fmtMs(totalMs)
          }
        </Text>
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
    minWidth: 180,
    maxWidth: 260,
  },

  playBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#00C896',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  playBtnMine: {
    backgroundColor: '#FFFFFF',
  },
  playIcon: {
    color: '#0D0D0D',
    fontSize: 15,
  },
  playIconMine: {
    color: '#00C896',
  },

  waveformArea: {
    flex: 1,
    gap: 4,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 32,
  },
  bar: {
    width: 3,
    borderRadius: 1.5,
  },
  timer: {
    color: '#888888',
    fontSize: 11,
    fontFamily: 'DMSans_400Regular',
  },
  timerMine: {
    color: '#FFFFFF99',
  },
});
