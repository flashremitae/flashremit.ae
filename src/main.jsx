import React, { useEffect, useMemo, useState } from 'react';
import { supabase, supabaseConfigPresent } from './lib/supabase';
import CustomerDashboard from './components/CustomerDashboard';
import AdminDashboard from './components/AdminDashboard';
import { createRoot } from 'react-dom/client';
import { ArrowDownUp, ArrowRight, ArrowUpRight, BadgeCheck, Banknote, ChevronDown, CircleHelp, Globe2, LockKeyhole, Menu, ShieldCheck, Smartphone, Wallet, X, Zap } from 'lucide-react';
import './style.css';

const initialDestinations = [
  { code: 'IN', name: 'India', currency: 'INR', flag: '🇮🇳', rate: 23.10 },
  { code: 'PK', name: 'Pakistan', currency: 'PKR', flag: '🇵🇰', rate: 75.30 },
  { code: 'NP', name: 'Nepal', currency: 'NPR', flag: '🇳🇵', rate: 36.90 },
  { code: 'CN', name: 'China', currency: 'CNY', flag: '🇨🇳', rate: 1.88 },
  { code: 'BD', name: 'Bangladesh', currency: 'BDT', flag: '🇧🇩', rate: 33.00 },
  { code: 'LK', name: 'Sri Lanka', currency: 'LKR', flag: '🇱🇰', rate: 83.00 },
  { code: 'VN', name: 'Vietnam', currency: 'VND', flag: '🇻🇳', rate: 6900 },
  { code: 'TH', name: 'Thailand', currency: 'THB', flag: '🇹🇭', rate: 9.20 },
  { code: 'MY', name: 'Malaysia', currency: 'MYR', flag: '🇲🇾', rate: 1.19 },
  { code: 'SG', name: 'Singapore', currency: 'SGD', flag: '🇸🇬', rate: 0.36 },
  { code: 'ES', name: 'Spain', currency: 'EUR', flag: '🇪🇸', rate: 0.25 },
  { code: 'IT', name: 'Italy', currency: 'EUR', flag: '🇮🇹', rate: 0.25 },
  { code: 'FR', name: 'France', currency: 'EUR', flag: '🇫🇷', rate: 0.25 },
  { code: 'DE', name: 'Germany', currency: 'EUR', flag: '🇩🇪', rate: 0.25 },
  { code: 'NL', name: 'Netherlands', currency: 'EUR', flag: '🇳🇱', rate: 0.25 },
  { code: 'GB', name: 'United Kingdom', currency: 'GBP', flag: '🇬🇧', rate: 0.21 },
  { code: 'US', name: 'United States', currency: 'USD', flag: '🇺🇸', rate: 0.27 },
  { code: 'CA', name: 'Canada', currency: 'CAD', flag: '🇨🇦', rate: 0.37 },
  { code: 'AU', name: 'Australia', currency: 'AUD', flag: '🇦🇺', rate: 0.41 }
];

const destinationFacts={
  IN: { iso3: 'IND', capital: 'New Delhi', attractions: 'Taj Mahal · Jaipur · Kerala backwaters · Varanasi'.split(' · ') },
  PK: { iso3: 'PAK', capital: 'Islamabad', attractions: 'Faisal Mosque · Hunza Valley · Lahore Fort · Badshahi Mosque'.split(' · ') },
  NP: { iso3: 'NPL', capital: 'Kathmandu', attractions: 'Mount Everest region · Pokhara · Lumbini · Chitwan National Park'.split(' · ') },
  CN: { iso3: 'CHN', capital: 'Beijing', attractions: 'Great Wall · Forbidden City · Zhangjiajie · Terracotta Army'.split(' · ') },
  BD: { iso3: 'BGD', capital: 'Dhaka', attractions: 'Sundarbans · Cox’s Bazar · Srimangal · Sixty Dome Mosque'.split(' · ') },
  LK: { iso3: 'LKA', capital: 'Sri Jayawardenepura Kotte', attractions: 'Sigiriya · Ella · Galle Fort · Yala National Park'.split(' · ') },
  VN: { iso3: 'VNM', capital: 'Hanoi', attractions: 'Ha Long Bay · Hoi An · Ho Chi Minh City · Phong Nha'.split(' · ') },
  TH: { iso3: 'THA', capital: 'Bangkok', attractions: 'Grand Palace · Chiang Mai · Phuket · Ayutthaya'.split(' · ') },
  MY: { iso3: 'MYS', capital: 'Kuala Lumpur', attractions: 'Petronas Towers · Langkawi · George Town · Mount Kinabalu'.split(' · ') },
  SG: { iso3: 'SGP', capital: 'Singapore', attractions: 'Gardens by the Bay · Marina Bay Sands · Sentosa · Chinatown'.split(' · ') },
  ES: { iso3: 'ESP', capital: 'Madrid', attractions: 'Sagrada Família · Alhambra · Prado Museum · Seville'.split(' · ') },
  IT: { iso3: 'ITA', capital: 'Rome', attractions: 'Colosseum · Venice canals · Florence · Amalfi Coast'.split(' · ') },
  FR: { iso3: 'FRA', capital: 'Paris', attractions: 'Eiffel Tower · Louvre · Mont-Saint-Michel · French Riviera'.split(' · ') },
  DE: { iso3: 'DEU', capital: 'Berlin', attractions: 'Brandenburg Gate · Neuschwanstein Castle · Cologne Cathedral · Black Forest'.split(' · ') },
  NL: { iso3: 'NLD', capital: 'Amsterdam', attractions: 'Canal Ring · Rijksmuseum · Keukenhof · Kinderdijk'.split(' · ') },
  GB: { iso3: 'GBR', capital: 'London', attractions: 'Big Ben · Tower of London · Edinburgh Castle · Lake District'.split(' · ') },
  US: { iso3: 'USA', capital: 'Washington, D.C.', attractions: 'Grand Canyon · Statue of Liberty · Yellowstone · Yosemite'.split(' · ') },
  CA: { iso3: 'CAN', capital: 'Ottawa', attractions: 'Banff National Park · Niagara Falls · CN Tower · Old Québec'.split(' · ') },
  AU: { iso3: 'AUS', capital: 'Canberra', attractions: 'Sydney Opera House · Great Barrier Reef · Uluru · Great Ocean Road'.split(' · ') },
  GH: { iso3: 'GHA', capital: 'Accra', attractions: 'Cape Coast Castle · Kakum National Park · Mole National Park · Lake Volta'.split(' · ') },
  PH: { iso3: 'PHL', capital: 'Manila', attractions: 'Palawan · Boracay · Chocolate Hills · Banaue Rice Terraces'.split(' · ') },
  ID: { iso3: 'IDN', capital: 'Jakarta', attractions: 'Borobudur · Bali · Komodo National Park · Raja Ampat'.split(' · ') }
};

function App() {
  const [destinations, setDestinations] = useState(initialDestinations);
  const [destinationSearch, setDestinationSearch] = useState('');
  const [amount, setAmount] = useState('1000');
  const [destination, setDestination] = useState('IN');
  const [menuOpen, setMenuOpen] = useState(false);
  const [showDestinations, setShowDestinations] = useState(false);
  const [activeDestination, setActiveDestination] = useState(null);
  const [countryStats, setCountryStats] = useState({});
  const [countryStatsLoading, setCountryStatsLoading] = useState(false);
  const [fxRates, setFxRates] = useState({});
  const [fxUpdatedAt, setFxUpdatedAt] = useState(null);
  const [fxRateState, setFxRateState] = useState('loading');
  const [activeFaq, setActiveFaq] = useState(0);
  const [rewardRevealed, setRewardRevealed] = useState(false);
  const [walletDemoNumber, setWalletDemoNumber] = useState('050 XXX 1234');
  const [walletDemoAmount, setWalletDemoAmount] = useState('50');
  const [walletDemoSent, setWalletDemoSent] = useState(false);
  const [authMode, setAuthMode] = useState(() => window.location.pathname === '/register' ? 'signup' : window.location.pathname === '/login' ? 'login' : null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authUsername, setAuthUsername] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState('');
  const [authError, setAuthError] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [currentRole, setCurrentRole] = useState(null);
  const [roleLoading, setRoleLoading] = useState(false);

  useEffect(() => {
    const syncPath = () => setAuthMode(window.location.pathname === '/register' ? 'signup' : window.location.pathname === '/login' ? 'login' : null);
    window.addEventListener('popstate', syncPath);
    return () => window.removeEventListener('popstate', syncPath);
  }, []);

  useEffect(() => {
    let cancelled=false;
    async function loadAllCountries(){
      try {
        const response=await fetch('https://restcountries.com/v3.1/all?fields=name,cca2,cca3,currencies,capital,flags');
        if(!response.ok) throw new Error('Country catalogue unavailable');
        const rows=await response.json();
        const existing=new Map(initialDestinations.map(d=>[d.code,d]));
        const all=rows.filter(x=>x.cca2 && x.currencies && Object.keys(x.currencies).length).map(x=>{
          const currency=Object.keys(x.currencies)[0];
          const code=x.cca2.toUpperCase();
          const old=existing.get(code);
          destinationFacts[code]={...(destinationFacts[code]||{}),iso3:x.cca3,capital:x.capital?.[0]||'Not listed',attractions:destinationFacts[code]?.attractions||[]};
          return {code,name:x.name?.common||code,currency,flag:x.flag||'',rate:old?.rate??null};
        }).sort((a,b)=>a.name.localeCompare(b.name));
        if(!cancelled && all.length) setDestinations(all);
      } catch(error) { /* Keep the curated country list if the public catalogue is unavailable. */ }
    }
    loadAllCountries();
    return()=>{cancelled=true};
  },[]);

  useEffect(() => {
    let cancelled=false;
    async function loadCountryStats(){
      setCountryStatsLoading(true);
      try{
        const codes=destinations.map(d=>destinationFacts[d.code]?.iso3).filter(Boolean).join(';');
        const indicators=['SP.POP.TOTL','BX.TRF.PWKR.CD.DT'];
        const results=await Promise.all(indicators.map(async indicator=>{
          const response=await fetch('https://api.worldbank.org/v2/country/all/indicator/'+indicator+'?format=json&per_page=1000&date=2024:2025');
          if(!response.ok) throw new Error('Country data is temporarily unavailable');
          const payload=await response.json();
          return (payload?.[1]||[]).filter(x=>x.value!==null).sort((a,b)=>Number(b.date)-Number(a.date));
        }));
        if(cancelled)return;
        const next={};
        for(const d of destinations){
          const iso3=destinationFacts[d.code]?.iso3;
          const population=iso3?results[0].find(x=>x.countryiso3code===iso3):null;
          const remittance=iso3?results[1].find(x=>x.countryiso3code===iso3):null;
          next[d.code]={population:population?.value??null,populationYear:population?.date??null,remittance:remittance?.value??null,remittanceYear:remittance?.date??null};
        }
        setCountryStats(next);
      }catch(error){if(!cancelled) setCountryStats({});}
      finally{if(!cancelled)setCountryStatsLoading(false);}
    }
    loadCountryStats();
    return()=>{cancelled=true};
  },[destinations]);

  useEffect(() => {
    let cancelled = false;
    const preferredEndpoint = window.location.hostname.includes('netlify') ? '/.netlify/functions/fx-rates' : '/api/fx-rates';
    const endpoints = [preferredEndpoint, preferredEndpoint === '/api/fx-rates' ? '/.netlify/functions/fx-rates' : '/api/fx-rates'];
    async function loadFxRates() {
      for (const endpoint of endpoints) {
        try {
          const response = await fetch(endpoint, { headers: { Accept: 'application/json' } });
          const payload = await response.json();
          if (!response.ok || !payload?.data) continue;
          if (cancelled) return;
          setFxRates(payload.data);
          setFxUpdatedAt(payload.meta?.last_updated_at || null);
          setFxRateState('live');
          return;
        } catch {
          // Try the alternate hosting-provider endpoint, including on custom domains.
        }
      }
      if (!cancelled) setFxRateState('unavailable');
    }
    loadFxRates();
    const timer = window.setInterval(loadFxRates, 14400000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setCurrentUser(data.session?.user ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setCurrentUser(session?.user ?? null));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || !currentUser?.id) {
      setCurrentRole(null);
      setRoleLoading(false);
      return;
    }
    let cancelled = false;
    setRoleLoading(true);
    supabase.from('user_roles').select('role').eq('user_id', currentUser.id).maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        setCurrentRole(error ? null : (data?.role || null));
        setRoleLoading(false);
      });
    return () => { cancelled = true; };
  }, [currentUser?.id]);

  function openAuth(mode) {
    window.history.pushState({}, '', mode === 'signup' ? '/register' : '/login');
    setAuthMode(mode);
    setAuthMessage('');
    setAuthError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function submitAuth(event) {
    event.preventDefault();
    setAuthBusy(true);
    setAuthMessage('');
    setAuthError('');
    try {
      if (!supabaseConfigPresent || !supabase) throw new Error('Supabase configuration is missing. Check the Netlify environment variables and redeploy.');
      if (authMode === 'signup') {
        const username=authUsername.trim().toLowerCase();
        if(!/^[a-z0-9_]{3,24}$/.test(username)) throw new Error('Username must be 3–24 characters using letters, numbers or underscores.');
        const { data, error } = await supabase.auth.signUp({
          email: authEmail.trim(),
          password: authPassword,
          options: { data: { full_name: authName.trim(), username }, emailRedirectTo: window.location.origin }
        });
        if (error) throw error;
        if (data.session) {
          setCurrentUser(data.user);
          window.history.replaceState({}, '', '/');
          setAuthMode(null);
          setAuthMessage('Your account has been created and you are signed in.');
        } else {
          setAuthMessage('Registration received. Please check your email and confirm your address before signing in.');
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword });
        if (error) throw error;
        setCurrentUser(data.user);
        window.history.replaceState({}, '', '/');
        setAuthMode(null);
        setAuthMessage('You are signed in successfully. Your session is saved in this browser.');
      }
    } catch (error) {
      setAuthError(error?.message || 'Something went wrong. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setAuthError(error.message);
    else { window.history.replaceState({}, '', '/'); setCurrentUser(null); setAuthMode(null); setAuthMessage(''); }
  }
  const visibleDestinations = useMemo(() => destinations.filter(d => d.name.toLowerCase().includes(destinationSearch.trim().toLowerCase()) || d.currency.toLowerCase().includes(destinationSearch.trim().toLowerCase())), [destinations, destinationSearch]);
  const selected = destinations.find(d => d.code === destination) || destinations[0];
  const selectedRate = Number(fxRates[selected.currency]?.value) > 0 ? Number(fxRates[selected.currency].value) : null;
  const numericAmount = Math.max(0, Number(amount) || 0);
  const amountValid = numericAmount >= 100 && numericAmount <= 5000;
  const fee = numericAmount >= 800 ? 0 : numericAmount >= 100 ? 10 : 0;
  const rewardEligible = ['IN', 'PK'].includes(destination) && numericAmount >= 1000 && numericAmount <= 4000;
  const rewardCount = rewardEligible ? Math.floor(numericAmount) : 0;
  const received = useMemo(() => selectedRate ? numericAmount * selectedRate : null, [numericAmount, selectedRate]);
  const faqs = [
    ['How do I send money from the UAE?', 'Create an account, complete the required verification, add funds using an available payment method, then choose your beneficiary and confirm the transfer.'],
    ['How does the monthly reward work?', 'Eligible transfers from AED 1,000 to AED 4,000 to India or Pakistan can receive an extra 1 INR or PKR per AED transferred, up to four eligible transfers per customer per calendar month.'],
    ['Can I transfer between Flash Remit wallets?', "Eligible verified customers can transfer AED between Flash Remit wallets using the recipient's registered mobile number and a secure wallet passcode."]
  ];

  if (currentUser) {
    if (roleLoading) return <div className="fr-loading">Checking account permissions…</div>;
    if (['super_admin','admin','operations','finance'].includes(currentRole)) {
      return <AdminDashboard user={currentUser} role={currentRole} onSignOut={signOut}/>;
    }
    return <CustomerDashboard user={currentUser} onSignOut={signOut}/>;
  }

  if (authMode) {
    return <div className="auth-shell">
      <div className="auth-top"><a className="brand" href="#" onClick={(e) => {e.preventDefault();window.history.pushState({}, '', '/');setAuthMode(null)}}><span className="brand-mark"><ArrowUpRight size={23}/></span><span>flash<span>remit</span><small>.ae</small></span></a><button className="auth-back" onClick={() => {window.history.pushState({}, '', '/');setAuthMode(null)}}>Back to website</button></div>
      <main className="auth-main"><section className="auth-card">
        <div className="eyebrow">WELCOME TO FLASH REMIT</div>
        <h1>{authMode === 'signup' ? 'Create your account.' : 'Welcome back.'}</h1>
        <p>{authMode === 'signup' ? 'Register with your email to get started.' : 'Sign in to continue to your Flash Remit account.'}</p>
        {currentUser && <div className="auth-success">Signed in as {currentUser.email}</div>}
        {authMessage && <div className="auth-success" role="status">{authMessage}</div>}
        {authError && <div className="auth-error" role="alert">{authError}</div>}
        {!currentUser && <form onSubmit={submitAuth} className="auth-form">
          {authMode === 'signup' && <><label>Full name<input autoComplete="name" required value={authName} onChange={e => setAuthName(e.target.value)} placeholder="Your full name"/></label><label>Choose username<input autoComplete="username" required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]{3,24}" value={authUsername} onChange={e=>setAuthUsername(e.target.value.toLowerCase())} placeholder="e.g. flashuser24"/><small>3–24 letters, numbers or underscores. Usernames must be unique.</small></label></>}
          <label>Email address<input type="email" autoComplete="email" required value={authEmail} onChange={e => setAuthEmail(e.target.value)} placeholder="you@example.com"/></label>
          <label>Password<input type="password" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} minLength={6} required value={authPassword} onChange={e => setAuthPassword(e.target.value)} placeholder="At least 6 characters"/></label>
          <button className="btn btn-primary btn-full" type="submit" disabled={authBusy}>{authBusy ? 'Please wait…' : authMode === 'signup' ? 'Create account' : 'Log in'} <ArrowRight size={17}/></button>
        </form>}
        {currentUser && <button className="btn btn-dark btn-full" onClick={signOut}>Sign out</button>}
        <div className="auth-switch">{authMode === 'signup' ? 'Already have an account?' : "Don't have an account?"} <button onClick={() => openAuth(authMode === 'signup' ? 'login' : 'signup')}>{authMode === 'signup' ? 'Log in' : 'Sign up'}</button></div>
        <small className="auth-note">Identity verification may be required before wallet and transfer features are enabled.</small>
      </section></main>
    </div>;
  }

  return <div className="site-shell">
    <div className="topline"><span><Zap size={14}/> A smarter way to send from the UAE</span><span className="topline-right"><ShieldCheck size={14}/> Secure transfers • Clear fees • Helpful support</span></div>
    <header className="header">
      <a className="brand" href="#"><span className="brand-mark"><ArrowUpRight size={23}/></span><span>flash<span>remit</span><small>.ae</small></span></a>
      <nav className={menuOpen ? 'nav open' : 'nav'}>
        <a href="#how">How it works</a><a href="#destinations">Destinations</a><a href="#rewards">Rewards</a><a href="#wallets">Wallets</a><a href="#help">Help</a>
      </nav>
      <div className="header-actions"><button className="login-link nav-auth-button" onClick={() => openAuth('login')}>Log in</button><button className="btn btn-dark btn-small" onClick={() => openAuth('signup')}>Get started <ArrowRight size={15}/></button><button className="menu-btn" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X/> : <Menu/>}</button></div>
    </header>

    <main>
      <section className="fx-ticker" aria-label="AED reference exchange rates">
        <div className="fx-ticker-heading">
          <span><i className={fxRateState === 'live' ? 'fx-live-dot' : 'fx-muted-dot'}/>AED REFERENCE RATES</span>
          <small>{fxUpdatedAt ? 'Updated ' + new Date(fxUpdatedAt).toLocaleString() : fxRateState === 'loading' ? 'Checking rate feed…' : 'Reference rates unavailable'}</small>
        </div>
        <div className="fx-ticker-window"><div className="fx-ticker-track">
          {[0,1].map(copy => <div className="fx-ticker-group" key={copy} aria-hidden={copy === 1}>
            {Array.from(new Map(destinations.map(d => [d.currency, d])).values()).map(d => (
              <span className="fx-ticker-item" key={d.currency}><b>{d.flag} {d.currency}</b><strong>{fxRates[d.currency]?.value ? Number(fxRates[d.currency].value).toLocaleString('en-US',{maximumFractionDigits:6}) : '—'}</strong><small>per AED</small></span>
            ))}
          </div>)}
        </div></div>
        {fxRateState !== 'live' && <p className="fx-ticker-note">Reference rates are temporarily unavailable. Values are indicative market references, not guaranteed payout quotes.</p>}
      </section>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot"/> YOUR MONEY, CLOSER TO HOME</div>
          <h1>Send more home.<br/><em>Worry less.</em></h1>
          <p className="hero-lead">A simpler way to send money from the UAE. Know what your family receives before you transfer.</p>
          <div className="hero-points"><span><BadgeCheck/> Clear transfer details</span><span><LockKeyhole/> Security-minded design</span></div>
          <div className="hero-note"><span className="note-icon"><Globe2 size={18}/></span><span><b>One simple experience.</b><br/>From your AED balance to the people who matter.</span></div>
        </div>
        <div className="transfer-card" id="get-started">
          <div className="card-heading"><div><span className="mini-label">TRANSFER CALCULATOR</span><h2>Make your money count</h2></div><span className="secure-tag"><ShieldCheck size={14}/> Secure</span></div>
          <label className="field-label">You send</label>
          <div className="amount-box"><input aria-label="Amount in AED" type="number" min="100" max="5000" value={amount} onChange={e => setAmount(e.target.value)}/><span className="currency-pill"><span>🇦🇪</span> AED <ChevronDown size={15}/></span></div>
          <div className="swap-row"><span className="swap-line"/><span className="swap-icon"><ArrowDownUp size={16}/></span><span className="swap-line"/></div>
          <label className="field-label">They receive</label>
          <div className="receive-box"><div className="receive-value">{received===null?'—':Math.round(received).toLocaleString('en-US')}</div><button className="currency-select" onClick={() => setShowDestinations(!showDestinations)}><span>{selected.flag}</span> {selected.currency} <ChevronDown size={15}/></button></div>
          {showDestinations && <div className="destination-menu">{destinations.map(d => <button key={d.code} onClick={() => {setDestination(d.code);setShowDestinations(false)}}><img src={'https://flagcdn.com/w40/'+d.code.toLowerCase()+'.png'} alt="" loading="lazy"/><span>{d.name}</span><b>{d.currency}</b></button>)}</div>}
          {!amountValid && <p className="disclaimer">Enter an amount between AED 100 and AED 5,000.</p>}
          <div className="calc-details"><div><span>Exchange rate</span><b>{selectedRate ? `1 AED = ${selectedRate.toLocaleString('en-US',{maximumFractionDigits:6})} ${selected.currency}` : 'Reference rate unavailable'}</b></div><div><span>Transfer fee</span><b>{fee === 0 ? 'AED 0' : 'AED 10'}</b></div>{rewardEligible && <div className="reward-line"><span>Estimated extra reward</span><b>+{rewardCount.toLocaleString()} {selected.currency}</b></div>}</div>
          <div className="calc-total"><span>Total to pay</span><b>AED {(numericAmount + fee).toLocaleString('en-US', {maximumFractionDigits:2})}</b></div>
          <p className="disclaimer">Indicative reference rate from Frankfurter. This is not a guaranteed payout quote; your final customer rate and payout amount are confirmed before transfer.</p>
          <button disabled={!amountValid || !selectedRate} onClick={() => openAuth('login')} className="btn btn-primary btn-full">Start a transfer <ArrowRight size={17}/></button>
        </div>
        <div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/>
      </section>

      <section className="trust-strip"><div><ShieldCheck/><span><b>Built around trust</b><small>Clear information at every step</small></span></div><div><Banknote/><span><b>Know your costs</b><small>Fees shown before confirmation</small></span></div><div><Smartphone/><span><b>Made for mobile</b><small>A smooth experience on the go</small></span></div><div><CircleHelp/><span><b>Here to help</b><small>Support when you need it</small></span></div></section>

      <section className="section transfer-journey-section" aria-label="Illustrative transfer journey demo"><div className="section-heading centered"><div className="eyebrow">CLEAR AT EVERY STAGE</div><h2>Know where your money is.</h2><p>See how a transfer moves from initiation to successful payout.</p></div><div className="journey-progress journey-home journey-demo"><div className="journey-line"><span/></div><div className="journey-step is-done"><i aria-label="Complete">✓</i><b>Transaction initiated</b><small>Your request is received</small></div><div className="journey-step is-done"><i aria-label="Complete">✓</i><b>Amount verified</b><small>Payment checks completed</small></div><div className="journey-step is-done"><i aria-label="Complete">✓</i><b>Processing payout</b><small>Funds are being sent</small></div><div className="journey-step is-done"><i aria-label="Complete">✓</i><b>Completed</b><small>Beneficiary payout confirmed</small></div></div><p className="journey-note"><ShieldCheck size={15}/> Illustrative journey only — your actual transfer status is shown in your account.</p></section>

      <section className="section destinations-section" id="destinations"><div className="section-heading"><div><div className="eyebrow">SEND TO THE PLACES THAT MATTER</div><h2>Home is never too far.</h2></div><a href="#destinations" className="text-link">Explore destinations <ArrowUpRight size={16}/></a></div><p className="destination-source">This is a country information directory. Actual remittance availability depends on a verified payout route and is not implied by a country appearing here.</p><label className="destination-search-label"><span>Find a country</span><input className="destination-search" type="search" placeholder="Search all countries or currencies" value={destinationSearch} onChange={e=>setDestinationSearch(e.target.value)}/></label><div className="destination-grid">{visibleDestinations.map(d => <button className={destination === d.code ? 'destination-tile selected' : 'destination-tile'} key={d.code} onClick={() => {setDestination(d.code);setActiveDestination(d.code)}}><img className="destination-flag-img" src={'https://flagcdn.com/w80/'+d.code.toLowerCase()+'.png'} alt={d.name+' flag'} loading="lazy"/><span className="dest-name">{d.name}</span><span className="dest-currency">{d.currency}</span><ArrowUpRight className="dest-arrow" size={16}/></button>)}</div>{visibleDestinations.length===0&&<p className="destination-empty">No countries match that search.</p>}{activeDestination&&(()=>{const d=destinations.find(x=>x.code===activeDestination);const f=destinationFacts[activeDestination]||{capital:'Not listed',attractions:[]};const stats=countryStats[activeDestination]||{};return <article className="destination-detail" key={activeDestination}><div className="destination-detail-head"><img src={'https://flagcdn.com/w160/'+d.code.toLowerCase()+'.png'} alt={d.name+' flag'}/><div><div className="eyebrow">DESTINATION GUIDE</div><h3>{d.name}</h3><span>{d.currency} · Capital: {f.capital}</span></div><button type="button" className="destination-detail-close" onClick={()=>setActiveDestination(null)} aria-label="Close destination details">×</button></div><div className="destination-stat-grid"><div><small>Population</small><b>{stats.population?Number(stats.population).toLocaleString('en-US'):(countryStatsLoading?'Loading data…':'Data unavailable')}</b><span>{stats.populationYear||'World Bank'}</span></div><div><small>Remittances received</small><b>{stats.remittance?'US$ '+(Number(stats.remittance)/1e9).toFixed(2)+' billion':(countryStatsLoading?'Loading data…':'Data unavailable')}</b><span>{stats.remittanceYear||'World Bank'}</span></div><div><small>Currency</small><b>{d.currency}</b><span>National currency</span></div><div><small>Capital city</small><b>{f.capital}</b><span>Capital</span></div></div><div className="destination-attractions"><h4>Popular places to visit</h4><div>{f.attractions.length?f.attractions.map(place=><span key={place}>{place}</span>):<span>Local highlights will be added to this country guide.</span>}</div></div><p className="destination-source">Population and personal remittance figures: World Bank indicators SP.POP.TOTL and BX.TRF.PWKR.CD.DT, latest available observation for 2024–2025. {countryStatsLoading?'Updating country statistics…':'Figures are subject to the reporting year shown.'}</p></article>})()}</section>

      <section className={rewardRevealed ? "reward-section reward-is-open" : "reward-section"} id="rewards"><button className="reward-art reward-art-button" type="button" aria-expanded={rewardRevealed} onClick={() => setRewardRevealed(v => !v)}><span className="reward-ring"><span>+1</span><small>EXTRA</small></span><span className="coin coin-a">₹</span><span className="coin coin-b">₨</span><span className="reward-caption">Tap to reveal<br/>your extra reward</span><span className="reward-art-hint">{rewardRevealed ? "Hide reward details" : "Reveal your reward"} <ArrowRight size={14}/></span></button><div className="reward-copy"><div className="eyebrow light-eyebrow">A LITTLE EXTRA GOES A LONG WAY</div><h2>More value on your<br/><em>India & Pakistan</em> transfers.</h2><p>Get an extra 1 INR or PKR for every AED transferred on eligible transactions.</p><div className="reward-rules"><div><b>AED 1,000–4,000</b><span>Eligible amount per transfer</span></div><div><b>4 transfers</b><span>Maximum per customer each UAE calendar month</span></div><div><b>+1 per AED</b><span>Extra INR or PKR reward</span></div></div><p className="reward-foot">The four-transfer monthly limit is shared across India and Pakistan. The offer applies to eligible transfers only.</p>{rewardRevealed && <div className="reward-reveal-panel" role="status"><div className="reward-reveal-heading"><span className="reward-live-dot"></span> YOUR EXTRA VALUE IS IN MOTION</div><div className="reward-slide-track"><div className="reward-virtual-card"><span className="virtual-card-brand">FLASH REMIT <small>REWARDS</small></span><span className="virtual-card-value">+1 <small>EXTRA</small></span><span className="virtual-card-bottom">INR / PKR FOR EVERY AED</span></div></div><div className="reward-examples"><div><small>Send AED 1,000</small><b>+1,000 INR / PKR</b></div><div><small>Send AED 2,500</small><b>+2,500 INR / PKR</b></div><div><small>Send AED 4,000</small><b>+4,000 INR / PKR</b></div></div><p>Choose India or Pakistan at transfer time. Up to four eligible transfers per month across both countries.</p><div className="reward-choice-heading"><h3>Choose how you receive your reward</h3><p>Your eligible extra INR or PKR can be delivered in either of these ways:</p></div><div className="reward-choice-grid"><article className="reward-choice-card"><span className="reward-choice-icon">₹ / ₨</span><h4>Send it with your transaction</h4><p>The extra INR or PKR is added to your beneficiary’s payout and sent together with the remittance.</p><small>Extra currency included in the transfer</small></article><article className="reward-choice-card"><span className="reward-choice-icon">↗</span><h4>Get cashback in your Rewards Wallet</h4><p>Your reward is converted using the locked transfer exchange rate and credited to your separate Rewards Wallet.</p><small>Withdraw to your Kotak Mahindra Bank account in India, subject to verification and withdrawal availability.</small></article></div><p className="reward-choice-disclaimer">The Rewards Wallet balance is separate from your AED wallet. Bank withdrawals are subject to account ownership checks, applicable limits and service availability. These are reward options; a bank withdrawal is not completed by viewing this page.</p></div>}</div></section>

      <section className="section connected-wallet-section" id="wallets">
        <div className="connected-wallet-copy">
          <div className="eyebrow">YOUR MONEY, YOUR CONTROL</div>
          <h2>More than a transfer.<br/><em>A connected wallet experience.</em></h2>
          <p>Send AED from your Flash Remit Wallet to friends and family using their registered mobile number. Keep your everyday wallet and Rewards Wallet clearly organised.</p>
          <div className="wallet-benefit-list">
            <span><ShieldCheck size={17}/> Secure, verified recipients</span>
            <span><Smartphone size={17}/> Send using a mobile number</span>
            <span><Zap size={17}/> Fast wallet-to-wallet transfers</span>
          </div>
          <div className="wallet-demo-note">Interactive preview only — no money moves and no real recipient is contacted.</div>
        </div>
        <div className="wallet-demo-panel">
          <div className="wallet-demo-heading"><span>FLASH REMIT WALLET</span><small><i/> DEMO EXPERIENCE</small></div>
          <div className="wallet-phones">
            <div className="wallet-phone wallet-phone-sender">
              <div className="phone-speaker"/>
              <div className="phone-brand"><span className="brand-mark"><ArrowUpRight size={15}/></span> flashremit</div>
              <div className="phone-label">YOUR AED WALLET</div>
              <div className="phone-balance">AED 1,250.00</div>
              <div className="phone-small-label">SEND TO</div>
              <div className="phone-recipient"><Smartphone size={15}/> {walletDemoNumber || 'Mobile number'}</div>
              <label className="phone-small-label" htmlFor="wallet-demo-amount">AMOUNT (AED)</label>
              <input id="wallet-demo-amount" className="phone-amount-input" inputMode="decimal" type="number" min="1" max="1250" value={walletDemoAmount} onChange={e=>{setWalletDemoAmount(e.target.value);setWalletDemoSent(false)}}/>
              <button className="wallet-demo-send" onClick={()=>setWalletDemoSent(true)} disabled={!walletDemoNumber.trim() || !(Number(walletDemoAmount)>0) || Number(walletDemoAmount)>1250}>Preview transfer <ArrowRight size={15}/></button>
              <small className="phone-demo-caption">Illustrative balance and transfer</small>
            </div>
            <div className="wallet-transfer-arrow"><ArrowRight size={22}/><small>WALLET<br/>TO WALLET</small></div>
            <div className="wallet-phone wallet-phone-recipient">
              <div className="phone-speaker"/>
              <div className="phone-brand"><span className="brand-mark"><ArrowUpRight size={15}/></span> flashremit</div>
              <div className="recipient-avatar">F</div>
              <b className="recipient-name">Friend or family</b>
              <span className="recipient-mobile">{walletDemoNumber || 'Mobile number'}</span>
              <div className="recipient-received">{walletDemoSent ? 'AED '+Number(walletDemoAmount).toFixed(2) : 'AED ••••'}</div>
              <small>{walletDemoSent ? 'Demo transfer preview' : 'Amount received'}</small>
              <div className={walletDemoSent?'recipient-status demo-complete':'recipient-status'}>{walletDemoSent ? '✓ Preview complete' : 'Waiting for preview'}</div>
              <small className="phone-demo-caption">No real funds transferred</small>
            </div>
          </div>
          <label className="wallet-demo-number-label" htmlFor="wallet-demo-number">Recipient mobile number</label>
          <input id="wallet-demo-number" className="wallet-demo-number" value={walletDemoNumber} onChange={e=>{setWalletDemoNumber(e.target.value);setWalletDemoSent(false)}} placeholder="Enter demo mobile number"/>
          <div className="wallet-demo-foot"><ShieldCheck size={15}/> Real transfers require an eligible account, verified recipient and sufficient available balance.</div>
        </div>
      </section>

      <section className="section how-section" id="how"><div className="section-heading centered"><div className="eyebrow">SIMPLE FROM START TO SENT</div><h2>Three steps. More peace of mind.</h2><p>Create, fund and send — a simple journey that keeps moving.</p></div><div className="steps-orbit" aria-label="Create your account, add money, send with clarity"><div className="steps-orbit-track"></div><div className="orbit-step orbit-step-one"><span className="step-number">01</span><div className="step-icon"><Smartphone/></div><h3>Create your account</h3><p>Register and complete the required identity verification.</p></div><div className="orbit-step orbit-step-two"><span className="step-number">02</span><div className="step-icon"><Wallet/></div><h3>Add money</h3><p>Choose an available way to fund your AED balance.</p></div><div className="orbit-step orbit-step-three"><span className="step-number">03</span><div className="step-icon"><ArrowUpRight/></div><h3>Send with clarity</h3><p>Choose a beneficiary, review the details and confirm.</p></div><div className="steps-orbit-core"><span>FLASH</span><b>REMIT</b><small>UAE → HOME</small></div></div></section>

      <section className="faq-section section" id="help"><div className="faq-intro"><div className="eyebrow">NEED A HAND?</div><h2>Good questions.<br/><em>Clear answers.</em></h2><p>Find out more about sending, rewards and wallet features.</p><a href="mailto:support@flashremit.ae" className="text-link">Contact support <ArrowUpRight size={16}/></a></div><div className="faq-list">{faqs.map(([q,a],i) => <div className={activeFaq===i?'faq-item active':'faq-item'} key={q}><button onClick={() => setActiveFaq(activeFaq===i?-1:i)}><span>{q}</span><span className="faq-plus">{activeFaq===i?'−':'+'}</span></button>{activeFaq===i && <p>{a}</p>}</div>)}</div></section>
    </main>
    <footer className="footer"><div className="footer-top"><a className="brand brand-footer" href="#"><span className="brand-mark"><ArrowUpRight size={23}/></span><span>flash<span>remit</span><small>.ae</small></span></a><p>Closer to home, with clarity at every step.</p><button onClick={() => openAuth('signup')} className="btn btn-primary">Get started <ArrowRight size={16}/></button></div><div className="footer-bottom"><span>© 2026 Flash Remit. All rights reserved.</span><span>Rates and services are subject to confirmation and applicable approvals.</span></div></footer>
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);