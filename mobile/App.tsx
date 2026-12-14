import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Button, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './src/lib/supabase';
import { enablePushNotifications } from './src/lib/notifications';
import AdminDashboard from './src/screens/AdminDashboard';

const ADMIN_ROLES = new Set(['super_admin', 'admin', 'compliance', 'operations', 'finance']);

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [accountRole, setAccountRole] = useState<'customer' | 'admin' | 'checking'>('checking');
  const [roleName, setRoleName] = useState('customer');
  const [roleError, setRoleError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [token, setToken] = useState('');
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    if (!session || !supabase) {
      setAccountRole('checking');
      setRoleName('customer');
      setRoleError('');
      return;
    }
    setAccountRole('checking');
    setRoleError('');
    supabase.from('user_roles').select('role').eq('user_id', session.user.id).maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setRoleError('We could not verify your account permissions. Please try again.');
          setAccountRole('checking');
          return;
        }
        const role = String(data?.role || 'customer').toLowerCase();
        setRoleName(role);
        setAccountRole(ADMIN_ROLES.has(role) ? 'admin' : 'customer');
      });
    return () => { active = false; };
  }, [session?.user.id]);

  const loadNotifications = async () => {
    if (!supabase || !session || accountRole !== 'customer') return;
    const { data, error } = await supabase.from('customer_notifications')
      .select('id,title,body,is_read,created_at,route')
      .eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(30);
    if (error) setMessage(error.message); else setItems(data ?? []);
  };

  useEffect(() => { if (session && accountRole === 'customer') void loadNotifications(); }, [session?.user.id, accountRole]);
  useEffect(() => {
    const received = Notifications.addNotificationReceivedListener(n => {
      setMessage(n.request.content.body?.toString() ?? 'You have a transaction update.');
      void loadNotifications();
    });
    const tapped = Notifications.addNotificationResponseReceivedListener(() => void loadNotifications());
    const appState = AppState.addEventListener('change', state => { if (state === 'active') void loadNotifications(); });
    return () => { received.remove(); tapped.remove(); appState.remove(); };
  }, [session?.user.id, accountRole]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setMessage('');
    try { await fn(); } catch (e: any) { setMessage(e?.message ?? 'Something went wrong.'); }
    finally { setBusy(false); }
  };
  const signOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setItems([]); setToken(''); setAccountRole('checking'); setRoleName('customer');
  };

  if (!supabase) return <SafeAreaView style={styles.center}><Text style={styles.title}>Flash Remit setup required</Text><Text>Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in the mobile build environment.</Text></SafeAreaView>;
  if (!session) return <SafeAreaView style={styles.center}><Text style={styles.brand}>FLASH REMIT</Text><Text style={styles.title}>Welcome back</Text><Text style={styles.muted}>Sign in to open your secure dashboard.</Text><TextInput style={styles.input} autoCapitalize="none" keyboardType="email-address" placeholder="Email" value={email} onChangeText={setEmail}/><TextInput style={styles.input} secureTextEntry placeholder="Password" value={password} onChangeText={setPassword}/><Button title={busy ? 'Please wait…' : 'Sign in'} disabled={busy} onPress={() => run(async () => { const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password }); if (error) throw error; })}/><View style={{height:12}}/><Button title="Create customer account" disabled={busy} onPress={() => run(async () => { const { error } = await supabase!.auth.signUp({ email: email.trim(), password }); if (error) throw error; setMessage('Check your email to confirm your account.'); })}/>{message ? <Text style={styles.message}>{message}</Text> : null}</SafeAreaView>;

  if (accountRole === 'checking') return <SafeAreaView style={styles.center}><ActivityIndicator size="large" color="#0B5FFF"/><Text style={styles.title}>Verifying account access</Text><Text style={styles.muted}>{roleError || 'Please wait while we securely identify your dashboard.'}</Text><Button title="Retry" onPress={() => { setAccountRole('checking'); setRoleError(''); if (session && supabase) { const client = supabase; void client.from('user_roles').select('role').eq('user_id', session.user.id).maybeSingle().then(({data,error}) => { if(error) setRoleError(error.message); else { const r=String(data?.role||'customer').toLowerCase(); setRoleName(r); setAccountRole(ADMIN_ROLES.has(r)?'admin':'customer'); } }); } }}/><Button title="Sign out" color="#A52A2A" onPress={() => run(signOut)}/></SafeAreaView>;

  if (accountRole === 'admin') return <SafeAreaView style={styles.page}><AdminDashboard email={session.user.email || ''} role={roleName} onSignOut={() => run(signOut)}/></SafeAreaView>;

  return <SafeAreaView style={styles.page}><ScrollView contentContainerStyle={styles.content}>
    <Text style={styles.brand}>FLASH REMIT</Text><Text style={styles.title}>Customer dashboard</Text><Text style={styles.muted}>{session.user.email}</Text>
    <View style={styles.card}><Text style={styles.cardTitle}>Your account</Text><Text style={styles.muted}>Your customer account is active. Wallet, beneficiaries, transfers, rewards and support remain customer-only services.</Text></View>
    <View style={styles.card}><Text style={styles.cardTitle}>Transaction alerts</Text><Text style={styles.muted}>Enable notifications to receive deposit, wallet, transfer, refund and rewards updates.</Text><View style={{height:12}}/><Button title={busy ? 'Enabling…' : 'Enable push notifications'} disabled={busy} onPress={() => run(async () => { const t = await enablePushNotifications(session); setToken(t); setMessage('Notifications enabled on this device.'); })}/>{token ? <Text style={styles.small}>This device is registered for transaction alerts.</Text> : null}</View>
    <View style={styles.card}><Text style={styles.cardTitle}>Recent notifications</Text><Button title="Refresh" onPress={loadNotifications}/>{items.length === 0 ? <Text style={styles.muted}>No notifications yet.</Text> : items.map(item => <View key={item.id} style={styles.notice}><Text style={styles.noticeTitle}>{item.title}</Text><Text>{item.body}</Text><Text style={styles.small}>{new Date(item.created_at).toLocaleString()}</Text></View>)}</View>
    {message ? <Text style={styles.message}>{message}</Text> : null}
    <Button title="Sign out" color="#A52A2A" onPress={() => run(signOut)}/>
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  page:{flex:1,backgroundColor:'#F4F7FC'},content:{padding:22,gap:16},center:{flex:1,justifyContent:'center',padding:26,gap:14,backgroundColor:'#F4F7FC'},brand:{fontSize:14,fontWeight:'900',letterSpacing:2,color:'#0B5FFF'},title:{fontSize:28,fontWeight:'800',color:'#061638'},muted:{color:'#64748B',lineHeight:21},input:{backgroundColor:'#FFF',borderWidth:1,borderColor:'#D9E2F0',borderRadius:12,padding:14},card:{backgroundColor:'#FFF',borderRadius:18,padding:18,gap:10,borderWidth:1,borderColor:'#E4EAF3'},cardTitle:{fontSize:18,fontWeight:'800',color:'#061638'},notice:{paddingVertical:12,borderTopWidth:1,borderTopColor:'#E8EDF5',gap:4},noticeTitle:{fontWeight:'700',color:'#061638'},small:{fontSize:11,color:'#64748B'},message:{color:'#0B5FFF',marginTop:8}
});
