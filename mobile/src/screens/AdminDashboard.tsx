import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Button, ScrollView, StyleSheet, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';

type Queue = { id: string; legal_name?: string; email?: string; mobile_number?: string; status?: string; submitted_at?: string; };

const MODULES = [
  ['Deposits', 'deposit_requests', 'pending'],
  ['Remittances', 'remittance_requests', 'pending'],
  ['Cancellations', 'remittance_cancellation_requests', 'pending'],
  ['Refunds', 'refund_requests', 'pending'],
  ['Withdrawals', 'customer_withdrawal_requests', 'pending'],
  ['Buy AED orders', 'buy_aed_orders', 'under_review'],
  ['Support tickets', 'support_tickets', 'open'],
] as const;

export default function AdminDashboard({ email, role, onSignOut }: { email: string; role: string; onSignOut: () => void }) {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [kyc, setKyc] = useState<Queue[]>([]);
  const [busyId, setBusyId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError('');
    const results = await Promise.all([
      ...MODULES.map(async ([label, table, status]) => {
        const { count, error: queryError } = await supabase!.from(table).select('id', { count: 'exact', head: true }).eq('status', status);
        return { label, count: count ?? 0, error: queryError?.message };
      }),
      (async () => {
        const { data, error: queryError } = await supabase!.from('kyc_applications')
          .select('id,legal_name,email,mobile_number,status,submitted_at')
          .eq('status', 'pending').order('submitted_at', { ascending: true }).limit(30);
        return { label: 'KYC', data: data ?? [], error: queryError?.message };
      })()
    ]);
    const next: Record<string, number> = {};
    for (const result of results) {
      if ('data' in result) setKyc(result.data as Queue[]);
      else next[result.label] = result.count;
      if (result.error) setError(v => v || result.error!);
    }
    setCounts(next);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const reviewKyc = async (item: Queue, decision: 'approved' | 'rejected') => {
    if (!supabase) return;
    Alert.alert(decision === 'approved' ? 'Approve KYC?' : 'Reject KYC?', 'This changes the customer verification status.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', style: decision === 'rejected' ? 'destructive' : 'default', onPress: () => {
        void (async () => {
          setBusyId(item.id);
          const { data: authData } = await supabase!.auth.getUser();
          const { error: updateError } = await supabase!.from('kyc_applications')
            .update({ status: decision, reviewed_by: authData.user?.id, reviewed_at: new Date().toISOString() })
            .eq('id', item.id);
          setBusyId('');
          if (updateError) Alert.alert('KYC review failed', updateError.message);
          else { Alert.alert('Updated', 'KYC status has been changed.'); await load(); }
        })();
      }}
    ]);
  };

  return <ScrollView style={styles.page} contentContainerStyle={styles.content}>
    <Text style={styles.brand}>FLASH REMIT · OPERATIONS</Text>
    <Text style={styles.title}>Admin dashboard</Text>
    <Text style={styles.muted}>{email} · {role.replaceAll('_', ' ')}</Text>
    <View style={styles.notice}><Text style={styles.noticeTitle}>Administrator access</Text><Text style={styles.muted}>This account is restricted to approved operations. Customer wallet and transfer screens are not available in this session.</Text></View>
    <View style={styles.row}><Text style={styles.section}>Pending work</Text><Button title="Refresh" onPress={() => void load()} /></View>
    {loading ? <ActivityIndicator size="large" color="#0B5FFF" /> : <View style={styles.grid}>
      {MODULES.map(([label]) => <View key={label} style={styles.metric}><Text style={styles.metricValue}>{counts[label] ?? '—'}</Text><Text style={styles.metricLabel}>{label}</Text></View>)}
      <View style={styles.metric}><Text style={styles.metricValue}>{kyc.length}</Text><Text style={styles.metricLabel}>Pending KYC (loaded)</Text></View>
    </View>}
    {error ? <Text style={styles.error}>{error}</Text> : null}
    <Text style={styles.section}>KYC review queue</Text>
    {!loading && kyc.length === 0 ? <Text style={styles.muted}>No pending KYC applications.</Text> : null}
    {kyc.map(item => <View key={item.id} style={styles.card}>
      <Text style={styles.cardTitle}>{item.legal_name || 'Customer'}</Text>
      <Text style={styles.muted}>{item.email || '—'} · {item.mobile_number || '—'}</Text>
      <Text style={styles.small}>Submitted: {item.submitted_at ? new Date(item.submitted_at).toLocaleString() : '—'}</Text>
      <View style={styles.row}>
        <View style={styles.action}><Button title={busyId === item.id ? 'Please wait…' : 'Approve'} disabled={!!busyId} onPress={() => void reviewKyc(item, 'approved')} /></View>
        <View style={styles.action}><Button title="Reject" color="#A52A2A" disabled={!!busyId} onPress={() => void reviewKyc(item, 'rejected')} /></View>
      </View>
    </View>)}
    <View style={styles.notice}><Text style={styles.noticeTitle}>More operations</Text><Text style={styles.muted}>Deposit, remittance, refund, withdrawal, Buy AED and support queues are shown above. Their payment-changing actions will be enabled only through their existing protected Supabase RPCs after each workflow is verified.</Text></View>
    <Button title="Sign out" color="#A52A2A" onPress={onSignOut} />
  </ScrollView>;
}

const styles = StyleSheet.create({
  page:{flex:1,backgroundColor:'#F4F7FC'},content:{padding:20,gap:14},brand:{fontSize:12,fontWeight:'900',letterSpacing:1.8,color:'#0B5FFF'},title:{fontSize:28,fontWeight:'800',color:'#061638'},muted:{color:'#64748B',lineHeight:20},notice:{backgroundColor:'#EAF1FF',padding:15,borderRadius:14,gap:6},noticeTitle:{fontWeight:'800',color:'#061638'},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},section:{fontSize:19,fontWeight:'800',color:'#061638',marginTop:8},grid:{flexDirection:'row',flexWrap:'wrap',gap:10},metric:{backgroundColor:'#FFF',borderRadius:14,padding:14,minWidth:'47%',flexGrow:1,borderWidth:1,borderColor:'#E4EAF3'},metricValue:{fontSize:24,fontWeight:'900',color:'#0B5FFF'},metricLabel:{color:'#334155',fontWeight:'600',marginTop:4},card:{backgroundColor:'#FFF',borderRadius:15,padding:15,gap:8,borderWidth:1,borderColor:'#E4EAF3'},cardTitle:{fontSize:17,fontWeight:'800',color:'#061638'},small:{fontSize:11,color:'#64748B'},action:{flex:1},error:{color:'#B42318'}
});
