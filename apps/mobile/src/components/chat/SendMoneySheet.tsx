/**
 * SendMoneySheet — bottom sheet to send ₦ directly inside a conversation.
 *
 * Opens as a Modal overlay, 3-step flow:
 *   1. Amount entry (quick chips + freeform)
 *   2. PIN confirmation (4-digit)
 *   3. Done / confirmation
 */
import { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  Animated,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { api } from '../../services/api';
import { useWalletStore } from '../../stores/walletStore';
import { ngnToKobo, formatAmount } from '@toriapp/shared';

type Step = 'amount' | 'pin' | 'done';

interface Props {
  visible: boolean;
  conversationId: string;
  recipientId: string;
  recipientName: string;
  onClose: () => void;
}

const QUICK_CHIPS = [500, 1000, 2000, 5000];

export function SendMoneySheet({
  visible,
  conversationId,
  recipientId,
  recipientName,
  onClose,
}: Props) {
  const [step, setStep] = useState<Step>('amount');
  const [amountNgn, setAmountNgn] = useState('');
  const [note, setNote] = useState('');
  const [pin, setPin] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const pinInputRef = useRef<TextInput>(null);

  const balanceKobo = useWalletStore((s) => s.balanceKobo);
  const setBalance = useWalletStore((s) => s.setBalance);

  const slideAnim = useRef(new Animated.Value(400)).current;

  const handleOpen = useCallback(() => {
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 65,
      friction: 11,
    }).start();
  }, [slideAnim]);

  const handleClose = useCallback(() => {
    Animated.timing(slideAnim, {
      toValue: 400,
      duration: 220,
      useNativeDriver: true,
    }).start(() => {
      setStep('amount');
      setAmountNgn('');
      setNote('');
      setPin('');
      setError('');
      onClose();
    });
  }, [slideAnim, onClose]);

  const parsedKobo = ngnToKobo(Number(amountNgn) || 0);
  const canProceed = parsedKobo >= 100 && parsedKobo <= balanceKobo; // min ₦1, max balance

  async function handleSend() {
    if (pin.length < 4) return;
    setIsLoading(true);
    setError('');
    try {
      const res = await api.post<{ data: { newBalanceKobo: number } }>('/wallet/send', {
        recipientId,
        amountKobo: parsedKobo,
        note: note.trim() || undefined,
        conversationId,
        pin,
      });
      setBalance(res.data.data.newBalanceKobo);
      setStep('done');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? 'Transfer failed. Try again.';
      setError(msg);
      setPin('');
    } finally {
      setIsLoading(false);
    }
  }

  if (!visible) return null;

  return (
    <Modal
      transparent
      animationType="none"
      visible={visible}
      onShow={handleOpen}
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={handleClose} />

        <Animated.View style={[styles.sheet, { transform: [{ translateY: slideAnim }] }]}>
          {/* Handle */}
          <View style={styles.handle} />

          {/* Header */}
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>
              {step === 'done' ? 'E don send! 🎉' : `Send money to ${recipientName}`}
            </Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* ── Step 1: Amount ── */}
          {step === 'amount' && (
            <View style={styles.stepWrap}>
              <Text style={styles.balanceHint}>
                Balance: {formatAmount(balanceKobo)}
              </Text>

              {/* Amount input */}
              <View style={styles.amountRow}>
                <Text style={styles.nairaSym}>₦</Text>
                <TextInput
                  style={styles.amountInput}
                  value={amountNgn}
                  onChangeText={(v) => setAmountNgn(v.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  placeholder="0"
                  placeholderTextColor="#444444"
                  maxLength={7}
                  autoFocus
                />
              </View>

              {/* Quick chips */}
              <View style={styles.chipRow}>
                {QUICK_CHIPS.map((v) => (
                  <TouchableOpacity
                    key={v}
                    style={[styles.chip, amountNgn === String(v) && styles.chipActive]}
                    onPress={() => setAmountNgn(String(v))}
                  >
                    <Text style={[styles.chipText, amountNgn === String(v) && styles.chipTextActive]}>
                      ₦{v.toLocaleString()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Note */}
              <TextInput
                style={styles.noteInput}
                value={note}
                onChangeText={setNote}
                placeholder="Add a note (optional)"
                placeholderTextColor="#444444"
                maxLength={100}
              />

              {/* Error */}
              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <TouchableOpacity
                style={[styles.primaryBtn, !canProceed && styles.primaryBtnDisabled]}
                onPress={() => {
                  setError('');
                  setStep('pin');
                  setTimeout(() => pinInputRef.current?.focus(), 100);
                }}
                disabled={!canProceed}
              >
                <Text style={styles.primaryBtnText}>Continue</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ── Step 2: PIN ── */}
          {step === 'pin' && (
            <View style={styles.stepWrap}>
              <Text style={styles.pinLabel}>Enter your 4-digit PIN to confirm</Text>
              <Text style={styles.pinAmount}>{formatAmount(parsedKobo)} → {recipientName}</Text>

              {/* 4-dot PIN display */}
              <View style={styles.pinDots}>
                {[0, 1, 2, 3].map((i) => (
                  <View key={i} style={[styles.pinDot, pin.length > i && styles.pinDotFilled]} />
                ))}
              </View>

              {/* Hidden input captures keystrokes */}
              <TextInput
                ref={pinInputRef}
                style={styles.hiddenInput}
                value={pin}
                onChangeText={(v) => {
                  const digits = v.replace(/[^0-9]/g, '').slice(0, 4);
                  setPin(digits);
                  if (digits.length === 4) handleSend();
                }}
                keyboardType="number-pad"
                maxLength={4}
                secureTextEntry
                caretHidden
              />

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              {isLoading && <ActivityIndicator color="#00C896" style={{ marginTop: 16 }} />}

              <TouchableOpacity onPress={() => { setPin(''); setStep('amount'); }} style={styles.backLink}>
                <Text style={styles.backLinkText}>← Change amount</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ── Step 3: Done ── */}
          {step === 'done' && (
            <View style={[styles.stepWrap, styles.doneWrap]}>
              <Text style={styles.doneIcon}>✅</Text>
              <Text style={styles.doneAmount}>{formatAmount(parsedKobo)}</Text>
              <Text style={styles.doneSub}>sent to {recipientName}</Text>
              {note ? <Text style={styles.doneNote}>"{note}"</Text> : null}
              <Text style={styles.doneBalance}>New balance: {formatAmount(balanceKobo)}</Text>

              <TouchableOpacity style={styles.primaryBtn} onPress={handleClose}>
                <Text style={styles.primaryBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  sheet: {
    backgroundColor: '#111111',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#1A1A1A',
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  handle: {
    width: 36,
    height: 4,
    backgroundColor: '#333333',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 8,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  sheetTitle: {
    fontFamily: 'Syne_700Bold',
    fontSize: 17,
    color: '#FFFFFF',
    flex: 1,
  },
  closeBtn: { padding: 4 },
  closeBtnText: { fontSize: 16, color: '#555555' },

  stepWrap: {
    paddingTop: 8,
  },
  balanceHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#555555',
    marginBottom: 12,
    textAlign: 'right',
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 2,
    borderColor: '#00C896',
    marginBottom: 20,
    paddingBottom: 4,
  },
  nairaSym: {
    fontFamily: 'Syne_700Bold',
    fontSize: 32,
    color: '#00C896',
    marginRight: 4,
  },
  amountInput: {
    flex: 1,
    fontFamily: 'Syne_700Bold',
    fontSize: 40,
    color: '#FFFFFF',
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
    flexWrap: 'wrap',
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1A1A1A',
  },
  chipActive: {
    borderColor: '#00C896',
    backgroundColor: '#00C89620',
  },
  chipText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 13,
    color: '#888888',
  },
  chipTextActive: {
    color: '#00C896',
  },
  noteInput: {
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#2A2A2A',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: 16,
  },
  errorText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: '#FF4444',
    textAlign: 'center',
    marginBottom: 12,
  },
  primaryBtn: {
    backgroundColor: '#00C896',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnDisabled: {
    backgroundColor: '#1A3A2A',
  },
  primaryBtnText: {
    fontFamily: 'Syne_700Bold',
    fontSize: 16,
    color: '#0D0D0D',
  },

  // PIN step
  pinLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#888888',
    textAlign: 'center',
    marginBottom: 8,
  },
  pinAmount: {
    fontFamily: 'Syne_700Bold',
    fontSize: 18,
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 24,
  },
  pinDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 24,
  },
  pinDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#333333',
    backgroundColor: 'transparent',
  },
  pinDotFilled: {
    backgroundColor: '#00C896',
    borderColor: '#00C896',
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  backLink: { alignItems: 'center', marginTop: 20 },
  backLinkText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#555555',
  },

  // Done step
  doneWrap: { alignItems: 'center', paddingTop: 16 },
  doneIcon: { fontSize: 48, marginBottom: 12 },
  doneAmount: {
    fontFamily: 'Syne_700Bold',
    fontSize: 32,
    color: '#00C896',
    marginBottom: 4,
  },
  doneSub: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: '#888888',
    marginBottom: 8,
  },
  doneNote: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#555555',
    fontStyle: 'italic',
    marginBottom: 8,
  },
  doneBalance: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: '#444444',
    marginBottom: 24,
  },
});
