import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDownUp, ArrowRight, ArrowUpRight, BadgeCheck, Banknote, ChevronDown, CircleHelp, Globe2, LockKeyhole, Menu, ShieldCheck, Smartphone, Wallet, X, Zap } from 'lucide-react';
import './style.css';

const destinations = [
  { code: 'IN', name: 'India', currency: 'INR', flag: '🇮🇳', rate: 22.50 },
  { code: 'PK', name: 'Pakistan', currency: 'PKR', flag: '🇵🇰', rate: 75.20 },
  { code: 'NP', name: 'Nepal', currency: 'NPR', flag: '🇳🇵', rate: 36.00 },
  { code: 'BD', name: 'Bangladesh', currency: 'BDT', flag: '🇧🇩', rate: 32.90 },
  { code: 'LK', name: 'Sri Lanka', currency: 'LKR', flag: '🇱🇰', rate: 82.10 },
  { code: 'PH', name: 'Philippines', currency: 'PHP', flag: '🇵🇭', rate: 15.40 }
];

function App() {
  const [amount, setAmount] = useState('1000');
  const [destination, setDestination] = useState('IN');
  const [menuOpen, setMenuOpen] = useState(false);
  const [showDestinations, setShowDestinations] = useState(false);
  const [activeFaq, setActiveFaq] = useState(0);
  const selected = destinations.find(d => d.code === destination) || destinations[0];
  const numericAmount = Math.max(0, Number(amount) || 0);
  const fee = numericAmount >= 800 ? 0 : numericAmount >= 100 ? 10 : 0;
  const rewardEligible = ['IN', 'PK'].includes(destination) && numericAmount >= 1000 && numericAmount <= 4000;
  const rewardCount = rewardEligible ? Math.floor(numericAmount) : 0;
  const received = useMemo(() => numericAmount * selected.rate, [numericAmount, selected.rate]);
  const faqs = [
    ['How do I send money from the UAE?', 'Create an account, complete the required verification, add funds using an available payment method, then choose your beneficiary and confirm the transfer.'],
    ['How does the monthly reward work?', 'Eligible transfers from AED 1,000 to AED 4,000 to India or Pakistan can receive an extra 1 INR or PKR per AED transferred, up to four eligible transfers per customer per calendar month.'],
    ['Can I transfer between Flash Remit wallets?', 'Wallet-to-wallet transfers are part of the planned Flash Remit experience. Availability and limits will be shown clearly when the feature is activated.']
  ];

  return <div className="site-shell">
    <div className="topline"><span><Zap size={14}/> A smarter way to send from the UAE</span><span className="topline-right"><ShieldCheck size={14}/> Secure transfers • Clear fees • Helpful support</span></div>
    <header className="header">
      <a className="brand" href="#"><span className="brand-mark"><ArrowUpRight size={23}/></span><span>flash<span>remit</span><small>.ae</small></span></a>
      <nav className={menuOpen ? 'nav open' : 'nav'}>
        <a href="#how">How it works</a><a href="#destinations">Destinations</a><a href="#rewards">Rewards</a><a href="#wallets">Wallets</a><a href="#help">Help</a>
      </nav>
      <div className="header-actions"><a className="login-link" href="#login">Log in</a><a className="btn btn-dark btn-small" href="#get-started">Get started <ArrowRight size={15}/></a><button className="menu-btn" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X/> : <Menu/>}</button></div>
    </header>

    <main>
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
          <div className="amount-box"><input aria-label="Amount in AED" type="number" min="0" value={amount} onChange={e => setAmount(e.target.value)}/><span className="currency-pill"><span>🇦🇪</span> AED <ChevronDown size={15}/></span></div>
          <div className="swap-row"><span className="swap-line"/><span className="swap-icon"><ArrowDownUp size={16}/></span><span className="swap-line"/></div>
          <label className="field-label">They receive</label>
          <div className="receive-box"><div className="receive-value">{Math.round(received).toLocaleString('en-US')}</div><button className="currency-select" onClick={() => setShowDestinations(!showDestinations)}><span>{selected.flag}</span> {selected.currency} <ChevronDown size={15}/></button></div>
          {showDestinations && <div className="destination-menu">{destinations.map(d => <button key={d.code} onClick={() => {setDestination(d.code);setShowDestinations(false)}}><span>{d.flag}</span><span>{d.name}</span><b>{d.currency}</b></button>)}</div>}
          <div className="calc-details"><div><span>Exchange rate</span><b>1 AED = {selected.rate.toFixed(2)} {selected.currency}</b></div><div><span>Transfer fee</span><b>{fee === 0 ? 'AED 0' : 'AED 10'}</b></div>{rewardEligible && <div className="reward-line"><span>Estimated extra reward</span><b>+{rewardCount.toLocaleString()} {selected.currency}</b></div>}</div>
          <div className="calc-total"><span>Total to pay</span><b>AED {(numericAmount + fee).toLocaleString('en-US', {maximumFractionDigits:2})}</b></div>
          <p className="disclaimer">Illustrative rate for website preview only. Final rates, fees and rewards are confirmed before a live transfer.</p>
          <a href="#login" className="btn btn-primary btn-full">Start a transfer <ArrowRight size={17}/></a>
        </div>
        <div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/>
      </section>

      <section className="trust-strip"><div><ShieldCheck/><span><b>Built around trust</b><small>Clear information at every step</small></span></div><div><Banknote/><span><b>Know your costs</b><small>Fees shown before confirmation</small></span></div><div><Smartphone/><span><b>Made for mobile</b><small>A smooth experience on the go</small></span></div><div><CircleHelp/><span><b>Here to help</b><small>Support when you need it</small></span></div></section>

      <section className="section destinations-section" id="destinations"><div className="section-heading"><div><div className="eyebrow">SEND TO THE PLACES THAT MATTER</div><h2>Home is never too far.</h2></div><a href="#all-destinations" className="text-link">Explore destinations <ArrowUpRight size={16}/></a></div><div className="destination-grid">{destinations.slice(0,5).map(d => <button className={destination === d.code ? 'destination-tile selected' : 'destination-tile'} key={d.code} onClick={() => {setDestination(d.code);window.scrollTo({top:0,behavior:'smooth'})}}><span className="flag">{d.flag}</span><span className="dest-name">{d.name}</span><span className="dest-currency">{d.currency}</span><ArrowUpRight className="dest-arrow" size={16}/></button>)}</div></section>

      <section className="reward-section" id="rewards"><div className="reward-art"><div className="reward-ring"><span>+1</span><small>EXTRA</small></div><div className="coin coin-a">₹</div><div className="coin coin-b">₨</div><div className="reward-caption">A little extra<br/>for your loved ones.</div></div><div className="reward-copy"><div className="eyebrow light-eyebrow">A LITTLE EXTRA GOES A LONG WAY</div><h2>More value on your<br/><em>India & Pakistan</em> transfers.</h2><p>Get an extra 1 INR or PKR for every AED transferred on eligible transactions.</p><div className="reward-rules"><div><b>AED 1,000–4,000</b><span>Eligible amount per transfer</span></div><div><b>4 transfers</b><span>Maximum per customer each month</span></div><div><b>+1 per AED</b><span>Extra INR or PKR reward</span></div></div><p className="reward-foot">Monthly limit is shared between India and Pakistan. Subject to eligibility and final offer terms.</p></div></section>

      <section className="section wallet-section" id="wallets"><div className="wallet-copy"><div className="eyebrow">YOUR MONEY, YOUR CONTROL</div><h2>More than a transfer.<br/><em>A connected wallet experience.</em></h2><p>Keep track of your AED balance, move money between supported Flash Remit wallets, and see rewards separately from your available funds.</p><a href="#get-started" className="text-link">Explore the experience <ArrowRight size={16}/></a></div><div className="wallet-visual"><div className="wallet-card-main"><div className="wallet-card-top"><span>FLASH REMIT <small>WALLET</small></span><Wallet size={21}/></div><div className="wallet-balance-label">AVAILABLE BALANCE</div><div className="wallet-balance">AED ••••••</div><div className="wallet-card-bottom"><span>YOUR AED WALLET</span><span>•••• 2048</span></div></div><div className="reward-wallet-card"><span className="reward-wallet-icon"><Zap size={18}/></span><span><b>Rewards Wallet</b><small>Promotional cashback, tracked separately</small></span><ArrowUpRight size={18}/></div><div className="wallet-transfer-chip"><ArrowDownUp size={16}/> Wallet to wallet</div></div></section>

      <section className="section how-section" id="how"><div className="section-heading centered"><div className="eyebrow">SIMPLE FROM START TO SENT</div><h2>Three steps. More peace of mind.</h2><p>Designed to make each step feel clear and straightforward.</p></div><div className="steps-grid"><div className="step"><span className="step-number">01</span><div className="step-icon"><Smartphone/></div><h3>Create your account</h3><p>Register and complete the required identity verification.</p></div><div className="step"><span className="step-number">02</span><div className="step-icon"><Wallet/></div><h3>Add money</h3><p>Choose an available way to fund your AED balance.</p></div><div className="step"><span className="step-number">03</span><div className="step-icon"><ArrowUpRight/></div><h3>Send with clarity</h3><p>Choose a beneficiary, review the details and confirm.</p></div></div></section>

      <section className="faq-section section" id="help"><div className="faq-intro"><div className="eyebrow">NEED A HAND?</div><h2>Good questions.<br/><em>Clear answers.</em></h2><p>Find out more about sending, rewards and wallet features.</p><a href="mailto:support@flashremit.ae" className="text-link">Contact support <ArrowUpRight size={16}/></a></div><div className="faq-list">{faqs.map(([q,a],i) => <div className={activeFaq===i?'faq-item active':'faq-item'} key={q}><button onClick={() => setActiveFaq(activeFaq===i?-1:i)}><span>{q}</span><span className="faq-plus">{activeFaq===i?'−':'+'}</span></button>{activeFaq===i && <p>{a}</p>}</div>)}</div></section>
    </main>
    <footer className="footer"><div className="footer-top"><a className="brand brand-footer" href="#"><span className="brand-mark"><ArrowUpRight size={23}/></span><span>flash<span>remit</span><small>.ae</small></span></a><p>Closer to home, with clarity at every step.</p><a href="#get-started" className="btn btn-primary">Get started <ArrowRight size={16}/></a></div><div className="footer-bottom"><span>© 2026 Flash Remit. All rights reserved.</span><span>Rates and services are subject to confirmation and applicable approvals.</span></div></footer>
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);