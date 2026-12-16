import React, { useEffect, useState } from 'react';
import Constants from 'expo-constants';
import { ActivityIndicator, Alert, AppState, Button, Platform, Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './src/lib/supabase';
import { enablePushNotifications } from './src/lib/notifications';
import AdminDashboard from './src/screens/AdminDashboard';
import CustomerDashboard from './src/screens/CustomerDashboard';

const ADMIN_ROLES = new Set(['super_admin', 'admin', 'compliance', 'operations', 'finance']);
const APP_VARIANT = Constants.expoConfig?.extra?.appVariant === 'admin' ? 'admin' : 'customer';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [accountRole, setAccountRole] = useState<'customer' | 'admin' | 'checking' | 'blocked'>('checking');
  const [roleName, setRoleName] = useState('customer');
  const [roleError, setRoleError] = useState('');
  const [email, setEmail] = useState('');
  const [authMode, setAuthMode] = useState<'login'|'register'>('login');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [authError, setAuthError] = useState('');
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
        setAccountRole(APP_VARIANT === 'admin' ? (ADMIN_ROLES.has(role) ? 'admin' : 'blocked') : (ADMIN_ROLES.has(role) ? 'blocked' : 'customer'));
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
    if (!session || (accountRole !== 'customer' && accountRole !== 'admin')) return;
    let cancelled = false;
    enablePushNotifications(session, accountRole).then(pushToken => {
      if (!cancelled) setToken(pushToken);
    }).catch(error => {
      if (!cancelled) setMessage(error?.message || 'Could not register this device for push notifications.');
    });
    return () => { cancelled = true; };
  }, [session?.user.id, accountRole]);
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
    setBusy(true); setMessage(''); setAuthError('');
    try { await fn(); } catch (e: any) { setAuthError(e?.message ?? 'Something went wrong.'); }
    finally { setBusy(false); }
  };
  const signOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setItems([]); setToken(''); setAccountRole('checking'); setRoleName('customer');
  };

  if (!supabase) return <SafeAreaView style={styles.center}><Text style={styles.title}>Flash Remit setup required</Text><Text>Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in the mobile build environment.</Text></SafeAreaView>;
  if (!session) return <SafeAreaView style={styles.authPage}><StatusBar barStyle="dark-content" backgroundColor="#F4F8F8"/><View style={styles.authBrand}><View style={styles.brandMark}><Text style={styles.brandMarkText}>FR</Text></View><Text style={styles.brand}>FLASH REMIT</Text><Text style={styles.tagline}>Move money with confidence.</Text></View><View style={styles.authCard}><Text style={styles.title}>{authMode==='login'?'Welcome back':'Create your account'}</Text><Text style={styles.muted}>{authMode==='login'?'Sign in to access your secure remittance account.':'Register to start your Flash Remit journey.'}</Text><Text style={styles.fieldLabel}>EMAIL ADDRESS</Text><TextInput style={styles.input} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="name@example.com" value={email} onChangeText={setEmail}/><Text style={styles.fieldLabel}>PASSWORD</Text><TextInput style={styles.input} secureTextEntry autoComplete={authMode==='login'?'current-password':'new-password'} placeholder="Enter your password" value={password} onChangeText={setPassword}/><Pressable style={[styles.primaryButton,busy&&styles.disabled]} disabled={busy} onPress={()=>run(async()=>{if(!email.trim()||!password)throw new Error('Enter your email address and password.');if(authMode==='login'){const {error}=await supabase!.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;}else{const {error}=await supabase!.auth.signUp({email:email.trim(),password});if(error)throw error;setMessage('Check your email to confirm your account.');}})}><Text style={styles.primaryButtonText}>{busy?(authMode==='login'?'Signing in…':'Creating account…'):(authMode==='login'?'Sign in securely':'Create account')}</Text></Pressable>{APP_VARIANT==='customer'?<Pressable style={styles.authSwitch} disabled={busy} onPress={()=>{setAuthMode(v=>v==='login'?'register':'login');setMessage('');setAuthError('');}}><Text style={styles.authSwitchText}>{authMode==='login'?"New to Flash Remit?  Create an account":"Already registered?  Sign in"}</Text></Pressable>:null}{message?<Text style={styles.message}>{message}</Text>:null}{authError?<Text style={styles.authError}>{authError}</Text>:null}</View><Text style={styles.securityNote}>SECURE ACCESS · UAE REMITTANCE SERVICES</Text></SafeAreaView>;

  if (accountRole === 'checking') return <SafeAreaView style={styles.center}><ActivityIndicator size="large" color="#12B8A6"/><Text style={styles.title}>Verifying account access</Text><Text style={styles.muted}>{roleError || 'Please wait while we securely identify your dashboard.'}</Text><Button title="Retry" onPress={() => { setAccountRole('checking'); setRoleError(''); if (session && supabase) { const client = supabase; void client.from('user_roles').select('role').eq('user_id', session.user.id).maybeSingle().then(({data,error}) => { if(error) setRoleError(error.message); else { const r=String(data?.role||'customer').toLowerCase(); setRoleName(r); setAccountRole(APP_VARIANT === 'admin' ? (ADMIN_ROLES.has(r) ? 'admin' : 'blocked') : (ADMIN_ROLES.has(r) ? 'blocked' : 'customer')); } }); } }}/><Button title="Sign out" color="#A52A2A" onPress={() => run(signOut)}/></SafeAreaView>;

  if (accountRole === 'blocked') return <SafeAreaView style={styles.center}><Text style={styles.title}>Access not permitted</Text><Text style={styles.muted}>{APP_VARIANT === 'admin' ? 'This Admin app is restricted to approved staff accounts.' : 'Please use the Admin app to access staff functions.'}</Text><Button title="Sign out" color="#A52A2A" onPress={() => run(signOut)}/></SafeAreaView>;

  if (accountRole === 'admin') return <SafeAreaView style={styles.page}><StatusBar barStyle="light-content" backgroundColor="#071A35"/><AdminDashboard email={session.user.email || ''} role={roleName} onSignOut={() => run(signOut)}/></SafeAreaView>;

  return <CustomerDashboard session={session} onSignOut={() => run(signOut)} />;
}

const styles = StyleSheet.create({
  page:{flex:1,backgroundColor:'#F4F7FC',paddingTop:Platform.OS==='android'?(StatusBar.currentHeight||0):0},content:{padding:22,gap:16},center:{flex:1,justifyContent:'center',padding:26,gap:14,backgroundColor:'#F4F7FC'},authPage:{flex:1,justifyContent:'center',padding:22,gap:25,backgroundColor:'#F4F8F8',paddingTop:Platform.OS==='android'?(StatusBar.currentHeight||0)+12:24},authBrand:{alignItems:'center',gap:7},brandMark:{width:58,height:58,borderRadius:19,backgroundColor:'#12B8A6',alignItems:'center',justifyContent:'center',marginBottom:5},brandMarkText:{fontSize:20,fontWeight:'900',color:'#071A35',letterSpacing:-1},brand:{fontSize:15,fontWeight:'900',letterSpacing:2,color:'#071A35'},tagline:{fontSize:13,color:'#64748B'},authCard:{backgroundColor:'#FFF',borderRadius:22,padding:21,gap:12,borderWidth:1,borderColor:'#E4EAF3',shadowColor:'#071A35',shadowOpacity:0.07,shadowRadius:18,shadowOffset:{width:0,height:8},elevation:3},title:{fontSize:27,fontWeight:'800',color:'#071A35'},muted:{color:'#64748B',lineHeight:21},fieldLabel:{fontSize:10,fontWeight:'900',letterSpacing:1,color:'#42566C',marginTop:6},input:{backgroundColor:'#FFF',borderWidth:1,borderColor:'#D9E2F0',borderRadius:12,padding:14,color:'#071A35'},primaryButton:{backgroundColor:'#12B8A6',borderRadius:12,padding:15,alignItems:'center',justifyContent:'center',marginTop:5},primaryButtonText:{fontSize:14,fontWeight:'900',color:'#071A35'},authSwitch:{alignItems:'center',paddingVertical:8},authSwitchText:{fontSize:13,fontWeight:'800',color:'#087F74'},securityNote:{fontSize:9,fontWeight:'900',letterSpacing:1.2,textAlign:'center',color:'#8493A3'},authError:{color:'#B42318',fontSize:12,marginTop:5},disabled:{opacity:0.5},card:{backgroundColor:'#FFF',borderRadius:18,padding:18,gap:10,borderWidth:1,borderColor:'#E4EAF3'},cardTitle:{fontSize:18,fontWeight:'800',color:'#071A35'},notice:{paddingVertical:12,borderTopWidth:1,borderTopColor:'#E8EDF5',gap:4},noticeTitle:{fontWeight:'700',color:'#071A35'},small:{fontSize:11,color:'#64748B'},message:{color:'#087F74',marginTop:8}
});
