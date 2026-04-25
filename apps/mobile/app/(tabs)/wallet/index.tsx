/**
 * Tori Wallet screen — balance, send, receive, transaction history
 */
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useWalletStore } from '../../../src/stores/walletStore';
import { api } from '../../../src/services/api';
import { formatAmount } from '@toriapp/shared';

export default function WalletScreen() {
  const insets = useSafeAreaInsets();
  const balance = useWalletStore((s) => s.balanceKobo);
  const txns = useWalletStore((s) => s.transactions);
  const { setBalance, setTransactions } = useWalletStore.getState();

  useQuery({
    queryKey: ['wallet'],
    queryFn: async () => {
      const res = await api.get<{ data: { balanceKobo: number } }>('/wallet/balance');
      setBalance(res.data.data.balanceKobo);
      return res.data.data;
    },
  });

  useQuery({
    queryKey: ['transactions'],
    queryFn: async () => {
      const res = await api.get<{ data: { transactions: any[] } }>('/wallet/transactions');
      setTransactions(res.data.data.transactions);
      return res.data.data;
    },
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Balance card */}
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Tori Wallet</Text>
        <Text style={styles.balanceAmount}>{formatAmount(balance)}</Text>
        <Text style={styles.balanceSub}>Available balance</Text>

        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/(tabs)/wallet/send')}>
            <Text style={styles.actionBtnIcon}>↑</Text>
            <Text style={styles.actionBtnLabel}>Send</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnGreen]}
            onPress={() => router.push('/(tabs)/wallet/fund')}
          >
            <Text style={[styles.actionBtnIcon, { color: '#0D0D0D' }]}>+</Text>
            <Text style={[styles.actionBtnLabel, { color: '#0D0D0D' }]}>Add Money</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => router.push('/(tabs)/wallet/withdraw')}
          >
            <Text style={styles.actionBtnIcon}>↓</Text>
            <Text style={styles.actionBtnLabel}>Withdraw</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Transactions */}
      <ScrollView style={styles.txList} showsVerticalScrollIndicator={false}>
        <Text style={styles.txHeader}>Recent Transactions</Text>
        {txns.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>₦</Text>
            <Text style={styles.emptyText}>No transactions yet</Text>
            <Text style={styles.emptySubtext}>Add money to get started</Text>
          </View>
        ) : (
          txns.slice(0, 20).map((tx) => (
            <View key={tx.id} style={styles.txRow}>
              <View style={styles.txLeft}>
                <Text style={styles.txIcon}>
                  {tx.type === 'credit' ? '↓' : '↑'}
                </Text>
              </View>
              <View style={styles.txInfo}>
                <Text style={styles.txDesc}>{tx.description ?? tx.type}</Text>
                <Text style={styles.txDate}>
                  {new Date(tx.createdAt).toLocaleDateString('en-NG')}
                </Text>
              </View>
              <Text style={[styles.txAmount, tx.type === 'credit' ? styles.txCredit : styles.txDebit]}>
                {tx.type === 'credit' ? '+' : '-'}{formatAmount(tx.amountKobo)}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0D' },
  balanceCard: {
    margin: 16,
    backgroundColor: '#111111',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#00C89630',
  },
  balanceLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: '#888888',
    marginBottom: 6,
  },
  balanceAmount: {
    fontFamily: 'Syne_700Bold',
    fontSize: 40,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  balanceSub: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#555555',
    marginBottom: 20,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  actionBtnGreen: {
    backgroundColor: '#00C896',
    borderColor: '#00C896',
    flex: 1.5,
  },
  actionBtnIcon: {
    fontFamily: 'Syne_700Bold',
    fontSize: 16,
    color: '#FFFFFF',
  },
  actionBtnLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: '#FFFFFF',
  },
  txList: {
    flex: 1,
    paddingHorizontal: 16,
  },
  txHeader: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: '#888888',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 48,
    gap: 8,
  },
  emptyIcon: {
    fontFamily: 'Syne_700Bold',
    fontSize: 40,
    color: '#333333',
  },
  emptyText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: '#555555',
  },
  emptySubtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: '#444444',
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: '#1A1A1A',
    gap: 12,
  },
  txLeft: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  txIcon: {
    fontFamily: 'Syne_700Bold',
    fontSize: 18,
    color: '#00C896',
  },
  txInfo: { flex: 1 },
  txDesc: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  txDate: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#555555',
  },
  txAmount: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
  },
  txCredit: { color: '#00C896' },
  txDebit: { color: '#FFFFFF' },
});
