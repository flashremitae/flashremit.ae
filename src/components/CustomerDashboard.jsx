import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import AdminDashboard from './AdminDashboard';
import DemoTransferPanel from './DemoTransferPanel';
import { downloadTransferInvoice } from '../lib/transferInvoice';
import { BANKS_BY_COUNTRY } from '../data/banksByCountry';
import {
  Activity, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, BadgeCheck, Bell, Building2,
  CircleHelp, Clock3, CreditCard, FileCheck2, Gift, Home, LogOut, Menu, Plus, Send,
  ShieldCheck, UserRound, Users, Wallet, X
} from 'lucide-react';

const NAV = [
  ['overview','Overview',Home],['kyc','Identity verification',FileCheck2],['wallet','AED Wallet',Wallet],
  ['rewards','Rewards Wallet',Gift],['add-money','Add Money',Plus],['beneficiaries','Beneficiaries',Users],
  ['wallet-transfer','Wallet transfers',ArrowLeftRight],['buy-aed','Buy AED',ArrowUpRight],['demo-transfers','Demo transfers',Send],['transfers','Send Money Internationally',Send],['support','Support',CircleHelp],['profile','My Profile',UserRound]
];
const PAYOUT_METHODS_BY_COUNTRY = {
  IN: [
    ['bank_account','Bank transfer'],['upi','UPI'],['airtel_money','Airtel Money'],
    ['mobikwik','MobiKwik'],['freecharge','Freecharge'],['amazon_pay','Amazon Pay']
  ],
  PK: [['bank_account','Bank transfer'],['jazzcash','JazzCash'],['easypaisa','Easypaisa']],
  NP: [['bank_account','Bank transfer']],
  BD: [['bank_account','Bank transfer']],
  LK: [['bank_account','Bank transfer']],
  CN: [['bank_account','Bank transfer']],
  VN: [['bank_account','Bank transfer']],
  TH: [['bank_account','Bank transfer']],
  MY: [['bank_account','Bank transfer']],
  SG: [['bank_account','Bank transfer']],
  ES: [['bank_account','Bank transfer']],
  IT: [['bank_account','Bank transfer']],
  FR: [['bank_account','Bank transfer']],
  DE: [['bank_account','Bank transfer']],
  NL: [['bank_account','Bank transfer']],
  GB: [['bank_account','Bank transfer']],
  US: [['bank_account','Bank transfer']],
  CA: [['bank_account','Bank transfer']],
  AU: [['bank_account','Bank transfer']]
};
const WALLET_PAYOUT_METHODS = new Set(['airtel_money','mobikwik','freecharge','amazon_pay','jazzcash','easypaisa']);
const PAYOUT_METHOD_LABELS = Object.fromEntries(Object.values(PAYOUT_METHODS_BY_COUNTRY).flat().map(([value,label])=>[value,label]));
const REMITTANCE_BOOKING_ENABLED = import.meta.env.VITE_REMITTANCE_BOOKING_ENABLED === 'true';
const money = n => 'AED ' + Number(n || 0).toLocaleString('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2});
const dateText = d => d ? new Date(d).toLocaleString('en-AE',{dateStyle:'medium',timeStyle:'short'}) : '—';
const signed = (type) => ['deposit_credit','transfer_credit','refund_credit','adjustment','rewards_credit'].includes(type) ? 1 : -1;

const REMIT_STEPS=[['Transaction initiated','Your request has been received.'],['Amount verified','Payment and transfer details have been checked.'],['Processing payout','The payout is being processed.'],['Completed','The beneficiary payout has been confirmed.']];
function RemittanceProgress({status:rawStatus,createdAt,processedAt,completedAt}){
 const value=String(rawStatus||'pending').toLowerCase().replaceAll('-','_');
 const failed=['failed','cancelled','canceled','rejected','refunded'].includes(value);
 const complete=value==='completed'||value==='paid';
 const active=complete?3:value==='processing'||value==='payout_processing'?2:value==='amount_verified'||value==='verified'?1:0;
 return <div className={'fr-remit-progress '+(failed?'is-stopped':'')} aria-label={'Transfer progress: '+value}>
  <div className="fr-remit-progress-head"><b>Transfer progress</b><span>{failed?'Stopped · '+value.replaceAll('_',' '):value.replaceAll('_',' ')}</span></div>
  <div className="fr-remit-progress-track">{REMIT_STEPS.map(([label,desc],i)=>{const stamp=[createdAt,processedAt,processedAt,completedAt][i];return <div key={label} className={'fr-remit-stage fr-remit-color-'+i+' '+(failed?(i===active?'is-current':''):complete||i<active?'is-done':i===active?'is-current':'')}><i>{i<active&&!failed?'✓':i+1}</i><div><b>{label}</b><small>{desc}</small>{stamp&&<small className="fr-remit-stage-time">{dateText(stamp)}</small>}</div></div>})}</div>
  {failed&&<p className="fr-remit-progress-note">This transfer is not progressing. Please check the status details or contact support.</p>}
  {!failed&&value==='pending'&&<p className="fr-remit-progress-note">Amount verification is pending. The next stage will appear after the payment checks are completed.</p>}
 </div>;
}

export default function CustomerDashboard({ user, onSignOut }) {
  const [tab,setTab] = useState('overview');
  const [data,setData] = useState({profile:null,kyc:null,wallet:null,ledger:[],rewardsWallet:null,rewardsLedger:[],deposits:[],beneficiaries:[],remittances:[],walletTransfers:[],notifications:[],tickets:[],promotion:null,role:null,buyAedSettings:null,buyAedMethods:[],buyAedOrders:[],depositPaymentMethods:[]});
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(true);
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  const [mobileNav,setMobileNav] = useState(false);
  const [kyc,setKyc] = useState({legal_name:'',date_of_birth:'',nationality:'',residential_address:'',email:user.email||'',mobile_number:'',emirates_id_number:'',emirates_id_issue_date:'',emirates_id_expiry_date:'',employer_name:'',monthly_salary_aed:''});
  const [deposit,setDeposit] = useState({amount:'',deposit_method:'bank_transfer',payment_option:'',payment_reference:''});
  const [beneficiary,setBeneficiary] = useState({country_code:'IN',country_name:'India',recipient_name:'',payout_currency:'INR',payout_method:'bank_account',bank_name:'',bank_account_reference:'',iban:'',mobile_number:'',city:'',account_type:'',routing_code:'',branch_name:''});
  const [walletTransfer,setWalletTransfer] = useState({mobile:'',amount:'',passcode:''});
  const [walletRecipient,setWalletRecipient] = useState(null);
  const [walletRecipientLoading,setWalletRecipientLoading] = useState(false);
  const [passcode,setPasscode] = useState('');
  const [profileUsername,setProfileUsername] = useState('');
  const [support,setSupport] = useState({subject:'',category:'account',description:''});
  const [rewardMove,setRewardMove] = useState({amount_aed:'',passcode:''});
  const [buyAed,setBuyAed] = useState({sender_name:'',inr_amount:'',transfer_date:'',payment_method:'upi',bank_name:'',payment_reference:''});
  const [withdraw,setWithdraw] = useState({wallet_type:'main',payout_method:'botim_pay',amount_aed:'',mobile_number:'',bank_name:'',account_holder_name:'',iban:'',passcode:''});
  const [requestReason,setRequestReason] = useState({});
  const [expandedRemittance,setExpandedRemittance] = useState(null);
  const [remitForm,setRemitForm] = useState({beneficiary_id:'',amount_aed:'',reward_mode:'none',passcode:''});
  const [remitQuote,setRemitQuote] = useState(null);
  const [quoteConfirmKey,setQuoteConfirmKey] = useState('');

  const loadData = useCallback(async (silent=false) => {
    if(!silent) setLoading(true); setError('');
    const specs = [
      ['profile',supabase.from('profiles').select('user_id,full_name,phone,username,customer_id').eq('user_id',user.id).maybeSingle()],
      ['kyc',supabase.from('kyc_applications').select('*').eq('user_id',user.id).order('created_at',{ascending:false}).limit(1).maybeSingle()],
      ['wallet',supabase.from('wallets').select('id,status,currency').eq('user_id',user.id).maybeSingle()],
      ['ledger',supabase.from('wallet_transactions').select('id,amount,entry_type,status,description,created_at,reference_type,reference_id').eq('user_id',user.id).order('created_at',{ascending:false})],
      ['rewardsWallet',supabase.from('rewards_wallets').select('id,currency').eq('user_id',user.id).maybeSingle()],
      ['rewardsLedger',supabase.from('rewards_wallet_transactions').select('amount_aed,entry_type,description,created_at').eq('user_id',user.id).order('created_at',{ascending:false})],
      ['deposits',supabase.from('deposit_requests').select('id,amount,deposit_method,payment_option,payment_reference,status,created_at,admin_notes').eq('user_id',user.id).order('created_at',{ascending:false}).limit(30)],
      ['beneficiaries',supabase.from('beneficiaries').select('id,country_code,country_name,recipient_name,payout_currency,payout_method,bank_name,bank_account_reference,iban,mobile_number,city,account_type,routing_code,branch_name').eq('user_id',user.id).order('created_at',{ascending:false})],
      ['remittances',supabase.from('remittance_requests').select('id,amount_aed,fee_aed,total_payable_aed,payout_currency,exchange_rate,recipient_amount,status,remittance_reference,reward_mode,reward_currency,reward_amount_local,reward_amount_aed,reward_slot_status,created_at,processed_at,completed_at,beneficiary_id,transaction_environment,sender_nationality_snapshot,recipient_name_snapshot,country_code_snapshot,country_name_snapshot,payout_method_snapshot,bank_name_snapshot,bank_account_reference_snapshot,iban_snapshot,swift_bic_snapshot,mobile_number_snapshot,city_snapshot,account_type_snapshot,routing_code_snapshot,branch_name_snapshot,invoice_snapshot_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(30)],
      ['walletTransfers',supabase.from('wallet_transfers').select('id,sender_user_id,recipient_user_id,sender_name,recipient_name,amount,status,created_at').or('sender_user_id.eq.'+user.id+',recipient_user_id.eq.'+user.id).order('created_at',{ascending:false}).limit(30)],
      ['notifications',supabase.from('customer_notifications').select('id,event_type,title,body,is_read,created_at,route').eq('user_id',user.id).order('created_at',{ascending:false}).limit(15)],
      ['tickets',supabase.from('support_tickets').select('id,subject,category,description,status,staff_reply,created_at,updated_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(20)],
      ['promotion',supabase.from('remittance_reward_promotion').select('enabled,expires_at').limit(1).maybeSingle()],
      ['buyAedSettings',supabase.from('buy_aed_settings').select('id,inr_per_aed,is_enabled,payment_instructions').eq('id',true).maybeSingle()],
      ['buyAedMethods',supabase.from('buy_aed_payment_methods').select('id,bank_name,account_holder_name,account_number,ifsc,branch_name,payment_instructions,is_enabled').eq('is_enabled',true)],
      ['buyAedOrders',supabase.from('buy_aed_orders').select('id,inr_amount,aed_amount,inr_per_aed,payment_method,bank_name,payment_reference,status,created_at,admin_notes').eq('user_id',user.id).order('created_at',{ascending:false}).limit(30)],
      ['depositPaymentMethods',supabase.from('deposit_payment_methods').select('id,method_code,display_name,bank_name,account_holder_name,account_number,iban,swift_code,branch_name,mobile_number,instructions').eq('is_enabled',true).order('display_order')],
      ['role',supabase.from('user_roles').select('role').eq('user_id',user.id).maybeSingle()]
    ];
    const results = await Promise.all(specs.map(async ([key,promise]) => [key,await promise]));
    const next = {};
    for (const [key,res] of results) {
      if (res.error && !['PGRST116'].includes(res.error.code)) {
        if (['profile','kyc','wallet','ledger','rewardsWallet','rewardsLedger','deposits','beneficiaries','remittances','walletTransfers','notifications','tickets','role','buyAedSettings','buyAedMethods','buyAedOrders','depositPaymentMethods'].includes(key)) setError(res.error.message);
      } else next[key] = res.data ?? (['ledger','rewardsLedger','deposits','beneficiaries','remittances','walletTransfers','notifications','tickets','buyAedMethods','buyAedOrders','depositPaymentMethods'].includes(key) ? [] : null);
    }
    setData(prev=>({...prev,...next}));
    if(next.profile) setProfileUsername(next.profile.username||'');
    if (next.kyc?.status === 'approved') setTab(t=>t==='kyc'?'overview':t);
    if (next.kyc) setKyc(v=>({...v,
      legal_name:next.kyc.legal_name||v.legal_name,
      date_of_birth:next.kyc.date_of_birth||v.date_of_birth,
      nationality:next.kyc.nationality||v.nationality,
      residential_address:next.kyc.residential_address||v.residential_address,
      email:next.kyc.email||v.email,
      mobile_number:next.kyc.mobile_number||next.profile?.phone||v.mobile_number,
      emirates_id_number:next.kyc.emirates_id_number||v.emirates_id_number,
      emirates_id_issue_date:next.kyc.emirates_id_issue_date||v.emirates_id_issue_date,
      emirates_id_expiry_date:next.kyc.emirates_id_expiry_date||v.emirates_id_expiry_date,
      employer_name:next.kyc.employer_name||v.employer_name,
      monthly_salary_aed:next.kyc.monthly_salary_aed??v.monthly_salary_aed
    }));
    else if (next.profile?.full_name) setKyc(v=>({...v,legal_name:v.legal_name||next.profile.full_name}));
    if (next.profile?.phone) setKyc(v=>({...v,mobile_number:v.mobile_number||next.profile.phone}));
    setLoading(false);
  },[user.id]);
  useEffect(()=>{loadData()},[loadData]);
  useEffect(()=>{const refresh=setInterval(()=>loadData(true),20000);return()=>clearInterval(refresh)},[loadData]);

  const mainBalance = useMemo(()=>data.ledger.filter(x=>x.status==='posted').reduce((s,x)=>s+(Number(x.amount)*signed(x.entry_type)),0),[data.ledger]);
  const rewardsBalance = useMemo(()=>data.rewardsLedger.reduce((s,x)=>s+(Number(x.amount_aed)*(x.entry_type==='reward_credit'?1:-1)),0),[data.rewardsLedger]);
  const approved = data.kyc?.status === 'approved';
  const registeredMobile = String(data.profile?.phone || data.kyc?.mobile_number || user.phone || '').replace(/\D/g,'');
  const customerId = data.profile?.customer_id || 'Pending assignment';
  const whatsappSupportUrl = (reason, transfer = null) => {
    const lines = [
      'Hello Flash Remit Support, I need help with a transfer.',
      'Customer ID: ' + customerId,
      'Customer name: ' + (data.profile?.full_name || data.kyc?.legal_name || user.email || 'Not available'),
      'Registered mobile: ' + (data.profile?.phone || data.kyc?.mobile_number || user.phone || 'Not available'),
      'Issue: ' + reason,
      'Transfer reference: ' + (transfer?.remittance_reference || 'Not selected'),
      'Transfer amount: ' + (transfer ? money(transfer.amount_aed) : 'Not specified'),
      'Destination currency: ' + (transfer?.payout_currency || 'Not specified'),
      'Please assist me. Thank you.'
    ];
    return 'https://wa.me/971541797541?text=' + encodeURIComponent(lines.join('\\n'));
  };
  const setField = (setter,key,value)=>setter(v=>({...v,[key]:value}));
  const act = async (fn) => {
    setBusy(true);setError('');setMessage('');
    try { const result=await fn(); if(result?.error) throw result.error; setMessage(result?.message||'Your request has been submitted.'); await loadData(); }
    catch(e){setError(e?.message||'Unable to complete this action.');}
    finally{setBusy(false);}
  };
  const saveProfile = e => {e.preventDefault();return act(async()=>{const username=profileUsername.trim().toLowerCase();if(!/^[a-z0-9_]{3,24}$/.test(username))throw new Error('Username must be 3–24 characters using letters, numbers or underscores.');const {error}=await supabase.from('profiles').update({username}).eq('user_id',user.id);if(error)throw error;return {message:'Your username has been saved.'};});};
  const submitKyc = e => {e.preventDefault();return act(async()=>{
    const digits=kyc.emirates_id_number.replace(/\D/g,'');
    if(digits.length!==15) throw new Error('Please enter the 15-digit Emirates ID number.');
    if(kyc.emirates_id_expiry_date && kyc.emirates_id_issue_date && kyc.emirates_id_expiry_date<=kyc.emirates_id_issue_date) throw new Error('Emirates ID expiry date must be after the issue date.');
    const {error}=await supabase.from('kyc_applications').insert({...kyc,emirates_id_number:digits,monthly_salary_aed:kyc.monthly_salary_aed?Number(kyc.monthly_salary_aed):null,user_id:user.id,status:'pending'});
    if(error) throw error;
    const {error:profileError}=await supabase.from('profiles').update({full_name:kyc.legal_name.trim(),phone:kyc.mobile_number.trim()}).eq('user_id',user.id);
     if(profileError) throw profileError;
    return {message:'KYC submitted. Our compliance team will review it.'};
  })};
  const submitDeposit = e => {e.preventDefault();return act(async()=>{
    const amount=Number(deposit.amount);
    if(!Number.isFinite(amount)||amount<100||amount>5000) throw new Error('Deposit amount must be between AED 100 and AED 5,000.');
    const {error}=await supabase.from('deposit_requests').insert({user_id:user.id,amount,currency:'AED',deposit_method:deposit.deposit_method,payment_option:deposit.payment_option,payment_reference:deposit.payment_reference.trim(),status:'pending'});
    if(error) throw error;setDeposit({amount:'',deposit_method:'bank_transfer',payment_option:'',payment_reference:''});return {message:'Deposit request submitted. Funds are added after admin verification.'};
  })};
  const submitBeneficiary = e => {e.preventDefault();return act(async()=>{
    const row={...beneficiary,user_id:user.id};
    if(!row.recipient_name.trim()) throw new Error('Enter the beneficiary name.');
    const allowedMethods=(PAYOUT_METHODS_BY_COUNTRY[row.country_code]||[['bank_account','Bank transfer']]).map(([method])=>method);
    if(!allowedMethods.includes(row.payout_method)) throw new Error('That payout method is not configured for the selected destination.');
    if(row.payout_method==='bank_account'){
      if(!row.bank_name.trim()) throw new Error('Enter the beneficiary bank name.');
      if(!row.bank_account_reference.trim()&&!row.iban.trim()) throw new Error('Enter the bank account number or IBAN.');
      if(row.country_code==='IN'&&!row.routing_code.trim()) throw new Error('Enter the Indian IFSC code.');
      if(!row.city.trim()) throw new Error('Enter the beneficiary city.');
      if(!row.account_type) throw new Error('Select the bank account type.');
    }
    if(['upi',...WALLET_PAYOUT_METHODS].includes(row.payout_method)&&!row.mobile_number.trim()) throw new Error(row.payout_method==='upi'?'Enter the UPI ID.':'Enter the wallet-linked mobile number.');
    const {error}=await supabase.from('beneficiaries').insert(row);
    if(error) throw error;return {message:'Beneficiary saved.'};
  })};
  const requestRemittanceQuote = e => {e.preventDefault();return act(async()=>{
    if(!approved) throw new Error('Your latest KYC application must be approved before sending internationally.');
    if(data.wallet?.status!=='active') throw new Error('Your AED wallet must be active before requesting a quote.');
    if(!remitForm.beneficiary_id) throw new Error('Choose a saved beneficiary.');
    const amount=Number(remitForm.amount_aed);
    if(!Number.isFinite(amount)||amount<100||amount>5000) throw new Error('Transfer amount must be between AED 100 and AED 5,000.');
    const {data:quote,error}=await supabase.rpc('create_remittance_quote',{
      p_beneficiary_id:remitForm.beneficiary_id,
      p_amount_aed:amount,
      p_reward_mode:isRewardEligible?remitForm.reward_mode:'none'
    });
    if(error) throw error;
    if(!quote?.id) throw new Error('The server did not return a valid quote. Please try again.');
    setRemitQuote(quote);
    setQuoteConfirmKey(crypto.randomUUID());
    return {message:'Your secure payout quote is ready. Review the locked details before confirming.'};
  })};
  const confirmRemittanceQuote = e => {e.preventDefault();return act(async()=>{
    if(!remitQuote?.id) throw new Error('Request a new quote before confirming.');
    if(!/^\d{6}$/.test(remitForm.passcode)) throw new Error('Enter your six-digit wallet passcode.');
    const {data:requestId,error}=await supabase.rpc('confirm_remittance_quote',{
      p_quote_id:remitQuote.id,
      p_passcode:remitForm.passcode,
      p_idempotency_key:quoteConfirmKey
    });
    if(error) throw error;
    setRemitQuote(null);setQuoteConfirmKey('');
    setRemitForm({beneficiary_id:'',amount_aed:'',reward_mode:'none',passcode:''});
    return {message:'Your remittance request was submitted. Funds are held for manual payout processing.'};
  })};
  const fetchWalletRecipient = async () => {
    const mobile=walletTransfer.mobile.trim();
    if(!mobile) {setError('Enter the recipient registered mobile number first.');return;}
    setWalletRecipient(null);setWalletRecipientLoading(true);setError('');setMessage('');
    try {
      const {data:rows,error}=await supabase.rpc('lookup_wallet_transfer_recipient',{p_mobile_number:mobile});
      if(error) throw error;
      if(!rows||rows.length!==1) throw new Error('No unique verified Flash Remit customer with an active AED wallet was found.');
      setWalletRecipient({...rows[0],lookupMobile:mobile});
      setMessage('Recipient details verified. Please confirm before sending.');
    } catch(err) {setError(err.message||'Unable to find this recipient.');}
    finally {setWalletRecipientLoading(false);}
  };
  const submitWalletTransfer = e => {e.preventDefault();return act(async()=>{
    const amount=Number(walletTransfer.amount);
    if(!Number.isFinite(amount)||amount<=0) throw new Error('Enter a valid transfer amount.');
    if(!walletTransfer.passcode) throw new Error('Enter your wallet passcode.');
    if(!walletRecipient||walletRecipient.lookupMobile!==walletTransfer.mobile.trim()) throw new Error('Fetch and confirm the recipient details before sending.');
    const {error}=await supabase.rpc('send_wallet_transfer_secure',{p_mobile_number:walletTransfer.mobile.trim(),p_amount:amount,p_request_id:crypto.randomUUID(),p_passcode:walletTransfer.passcode});
    if(error) throw error;setWalletTransfer({mobile:'',amount:'',passcode:''});setWalletRecipient(null);return {message:'Wallet transfer completed.'};
  })};
  const savePasscode = e => {e.preventDefault();return act(async()=>{
    if(!/^\d{6}$/.test(passcode)) throw new Error('Wallet passcode must contain 6 digits.');
    const {error}=await supabase.rpc('set_wallet_passcode',{p_passcode:passcode});
    if(error) throw error;setPasscode('');return {message:'Wallet passcode saved securely.'};
  })};
  const submitBuyAed = e => {e.preventDefault();return act(async()=>{
    const inr=Number(buyAed.inr_amount);
    if(!Number.isFinite(inr)||inr<=0) throw new Error('Enter a valid INR amount.');
    const {error}=await supabase.rpc('submit_buy_aed_order',{
      p_sender_name:buyAed.sender_name.trim(),p_inr_amount:inr,p_transfer_date:buyAed.transfer_date,
      p_payment_method:buyAed.payment_method,p_bank_name:buyAed.bank_name.trim(),
      p_payment_reference:buyAed.payment_reference.trim()||null,p_receipt_path:null
    });
    if(error) throw error;
    setBuyAed({sender_name:'',inr_amount:'',transfer_date:'',payment_method:'upi',bank_name:'',payment_reference:''});
    return {message:'Buy AED request submitted for manual verification.'};
  })};
  const submitSupport = e => {e.preventDefault();return act(async()=>{
    const {error}=await supabase.from('support_tickets').insert({user_id:user.id,...support,status:'open'});
    if(error) throw error;setSupport({subject:'',category:'account',description:''});return {message:'Support ticket submitted.'};
  })};
  const submitWithdrawal = e => {e.preventDefault();return act(async()=>{
    const amount=Number(withdraw.amount_aed);
    if(!Number.isFinite(amount)||amount<=0) throw new Error('Enter a valid withdrawal amount.');
    if(!withdraw.passcode) throw new Error('Enter your wallet passcode.');
    const {error}=await supabase.rpc('create_customer_withdrawal_request',{p_wallet_type:tab==='rewards'?'rewards':'main',p_payout_method:withdraw.payout_method,p_amount_aed:amount,p_bank_name:withdraw.bank_name||null,p_account_holder_name:withdraw.account_holder_name||null,p_iban:withdraw.iban||null,p_mobile_number:withdraw.mobile_number||null,p_passcode:withdraw.passcode});
    if(error) throw error;setWithdraw(v=>({...v,amount_aed:'',passcode:''}));return {message:'Withdrawal request submitted for review.'};
  })};
  const requestAction = (kind,id) => act(async()=>{
    const reason=(requestReason[id]||'').trim();if(reason.length<5)throw new Error('Please enter a reason of at least 5 characters.');
    const rpc=kind==='refund'?'request_remittance_refund':'request_remittance_cancellation';
    const {error}=await supabase.rpc(rpc,{p_request_id:id,p_reason:reason});if(error)throw error;
    return {message:kind==='refund'?'Refund request submitted.':'Cancellation request submitted.'};
  });
  const transferRewards = e => {e.preventDefault();return act(async()=>{
    const amount=Number(rewardMove.amount_aed);if(!Number.isFinite(amount)||amount<=0)throw new Error('Enter a valid amount.');
    if(!rewardMove.passcode)throw new Error('Enter your wallet passcode.');
    const {error}=await supabase.rpc('transfer_rewards_to_main_wallet',{p_amount_aed:amount,p_passcode:rewardMove.passcode});if(error)throw error;
    setRewardMove({amount_aed:'',passcode:''});return {message:'Rewards moved to your AED Wallet.'};
  })};

  const selectedRemitBeneficiary = data.beneficiaries.find(b=>b.id===remitForm.beneficiary_id);
  const remitAmountNumber = Number(remitForm.amount_aed);
  const isRewardEligible = !!selectedRemitBeneficiary
    && ['IN','PK'].includes(String(selectedRemitBeneficiary.country_code||'').toUpperCase())
    && ((String(selectedRemitBeneficiary.country_code||'').toUpperCase()==='IN' && String(selectedRemitBeneficiary.payout_currency||'').toUpperCase()==='INR')
      || (String(selectedRemitBeneficiary.country_code||'').toUpperCase()==='PK' && String(selectedRemitBeneficiary.payout_currency||'').toUpperCase()==='PKR'))
    && Number.isFinite(remitAmountNumber) && remitAmountNumber>=1100 && remitAmountNumber<=5000;
  const kycStatus = data.kyc?.status || 'not_submitted';
  const title = NAV.find(x=>x[0]===tab)?.[1] || 'Overview';
  const status = s => <span className={'fr-status fr-status-'+String(s||'pending').toLowerCase().replaceAll('_','-')}>{String(s||'pending').replaceAll('_',' ')}</span>;
  const field = (label,key,type='text',required=true,placeholder='') => <label className="fr-field">{label}<input type={type} required={required} value={kyc[key]??''} placeholder={placeholder} onChange={e=>setField(setKyc,key,e.target.value)}/></label>;
  const openTab = t=>{setTab(t);setMobileNav(false);setMessage('');setError('')};

  if (!loading && ['super_admin','admin','compliance','operations','finance'].includes(data.role?.role)) return <AdminDashboard user={user} role={data.role.role} onSignOut={onSignOut}/>;

  return <div className="fr-app">
    <aside className={'fr-sidebar '+(mobileNav?'fr-sidebar-open':'')}>
      <div className="fr-brand"><span className="fr-brand-icon"><ArrowUpRight size={21}/></span><span>flash<span>remit</span><small>.ae</small></span><button className="fr-mobile-close" onClick={()=>setMobileNav(false)}><X/></button></div>
      <div className="fr-side-caption">CUSTOMER MENU</div>
      <nav>{NAV.filter(([id])=>!(id==='kyc'&&approved)).map(([id,label,Icon])=><button key={id} className={tab===id?'active':''} onClick={()=>openTab(id)}><Icon size={17}/><span>{label}</span>{id==='kyc'&&kycStatus!=='approved'&&<i/>}</button>)}</nav>
      <button className="fr-logout fr-sidebar-signout" onClick={onSignOut}><LogOut size={16}/> Sign out</button>
    </aside>
    {mobileNav&&<button className="fr-scrim" onClick={()=>setMobileNav(false)} aria-label="Close navigation"/>}
    <main className="fr-main">
      <header className="fr-topbar"><button className="fr-menu" onClick={()=>setMobileNav(true)}><Menu/></button><div><small>FLASH REMIT / CUSTOMER</small><h1>{title}</h1></div><div className="fr-top-user"><span>{user.email}</span><button onClick={()=>openTab('overview')} aria-label="Notifications"><Bell size={18}/>{data.notifications.some(n=>!n.is_read)&&<i/>}</button></div></header>
      <div className="fr-content">
        {message&&<div className="fr-alert fr-alert-ok">{message}</div>}{error&&<div className="fr-alert fr-alert-error">{error}</div>}
        {loading?<div className="fr-loading">Loading your secure account…</div>:<>
        {tab==='overview'&&<><div className="fr-welcome"><div><span className="fr-kicker">YOUR FLASH REMIT ACCOUNT</span><h2>Hello, {(data.profile?.full_name||user.email?.split('@')[0]||'there').split(' ')[0]}.</h2><p>Manage your AED wallet, beneficiaries and transfers from one place.</p></div><div className="fr-kyc-chip">{status(kycStatus)}</div></div>
          <div className="fr-metrics"><div className="fr-metric"><span><Wallet/> AED WALLET</span><b>{money(mainBalance)}</b><small>{data.wallet?.status==='active'?'Active wallet':'Wallet becomes available after KYC approval'}</small></div><div className="fr-metric"><span><Gift/> REWARDS WALLET</span><b>{money(rewardsBalance)}</b><small>Promotional cashback balance</small></div><div className="fr-metric"><span><Send/> TRANSFERS</span><b>{data.remittances.length}</b><small>Recent remittance requests</small></div></div>
          {!approved&&<div className="fr-callout"><ShieldCheck/><div><b>Complete identity verification</b><p>Submit your details for review. Wallet deposits, beneficiary management and transfers unlock after approval.</p></div><button onClick={()=>openTab('kyc')}>Complete KYC <ArrowUpRight size={15}/></button></div>}
          <div className="fr-section-head"><div><h3>Recent activity</h3><p>Your latest wallet entries and remittance requests.</p></div><button onClick={()=>openTab('wallet')}>View wallet activity</button></div>
          <div className="fr-panel"><ActivityTable rows={data.ledger.slice(0,6)} transfers={data.walletTransfers}/></div>
          <div className="fr-section-head"><div><h3>Quick actions</h3><p>Common account tasks.</p></div></div><div className="fr-quick-grid"><button onClick={()=>openTab('add-money')}><Plus/>Add Money</button><button onClick={()=>openTab('beneficiaries')}><Users/>Manage beneficiaries</button><button onClick={()=>openTab('wallet-transfer')}><ArrowLeftRight/>Wallet transfer</button><button onClick={()=>openTab('support')}><CircleHelp/>Contact support</button></div>
        </>}
        {tab==='kyc'&&<><SectionIntro title="Identity verification" text="Complete your customer details. No Emirates ID photo upload is required."/><div className="fr-panel fr-form-panel">{data.kyc&&<div className="fr-kyc-current">Current application: {status(data.kyc.status)} {data.kyc.admin_notes&&<p>Review note: {data.kyc.admin_notes}</p>}</div>}
          {approved?<div className="fr-approved"><BadgeCheck/><h3>Your identity is verified</h3><p>Your approved KYC is on file. Wallet and beneficiary services are available.</p></div>:data.kyc&&['pending','under_review'].includes(data.kyc.status)?<div className="fr-approved"><Clock3/><h3>Your application is under review</h3><p>Your KYC details have been submitted. You can use wallet and remittance features after approval.</p></div>:<form className="fr-form-grid" onSubmit={submitKyc}>
            {field('Full legal name','legal_name')}{field('Email address','email','email')}{field('Mobile number','mobile_number','tel')}{field('Date of birth','date_of_birth','date')}{field('Nationality','nationality')}{field('Residential address','residential_address','text',false)}
            {field('Emirates ID number (15 digits)','emirates_id_number','text',true,'784XXXXXXXXXXXX')}
            {field('Emirates ID issue date','emirates_id_issue_date','date')}{field('Emirates ID expiry date','emirates_id_expiry_date','date')}{field('Employer name','employer_name')}{field('Monthly salary (AED)','monthly_salary_aed','number',false)}
            <div className="fr-form-note">Your personal information is submitted securely for compliance review. Emirates ID must contain 15 digits.</div>
            <button className="fr-primary" disabled={busy}>{busy?'Submitting…':'Submit for verification'}</button>
          </form>}</div></>}
        {tab==='wallet'&&<><SectionIntro title="AED Wallet" text="Your AED wallet balance is calculated from posted ledger entries. Wallet balances are not manually editable."/><div className="fr-wallet-hero"><span>AVAILABLE AED BALANCE</span><b>{money(mainBalance)}</b><small>{data.wallet?.status||'Not yet created'}</small>{data.profile?.customer_id&&<small>Customer ID: <strong>{data.profile.customer_id}</strong></small>}</div><div className="fr-panel"><PanelTitle title="Wallet activity"/><ActivityTable rows={data.ledger} transfers={data.walletTransfers}/></div><div className="fr-panel fr-form-panel"><PanelTitle title="Withdraw from AED Wallet"/><p className="fr-muted">Withdrawal requests are reviewed by the finance team. Funds are deducted only when the payout is marked paid.</p><form className="fr-form-grid" onSubmit={submitWithdrawal}><label className="fr-field">Withdrawal amount (AED)<input type="number" min="0.01" step="0.01" required value={withdraw.amount_aed} onChange={e=>setField(setWithdraw,'amount_aed',e.target.value)}/></label><label className="fr-field">Payout method<select value={withdraw.payout_method} onChange={e=>setField(setWithdraw,'payout_method',e.target.value)}><option value="botim_pay">BOTIM Pay</option><option value="uae_bank">UAE bank transfer</option></select></label>{withdraw.payout_method==='botim_pay'?<label className="fr-field">BOTIM mobile number<input value={withdraw.mobile_number} onChange={e=>setField(setWithdraw,'mobile_number',e.target.value)} required/></label>:<><label className="fr-field">Bank name<input value={withdraw.bank_name} onChange={e=>setField(setWithdraw,'bank_name',e.target.value)} required/></label><label className="fr-field">Account holder name<input value={withdraw.account_holder_name} onChange={e=>setField(setWithdraw,'account_holder_name',e.target.value)} required/></label><label className="fr-field">IBAN<input value={withdraw.iban} onChange={e=>setField(setWithdraw,'iban',e.target.value)} required/></label></>}<label className="fr-field">Wallet passcode<input type="password" inputMode="numeric" maxLength="6" value={withdraw.passcode} onChange={e=>setField(setWithdraw,'passcode',e.target.value)} required/></label><button className="fr-primary" disabled={busy||!approved}>Request AED withdrawal</button></form></div></>}
        {tab==='rewards'&&<><SectionIntro title="Rewards Wallet" text="View promotional cashback, move eligible cashback to your AED Wallet, or request a withdrawal."/><div className="fr-wallet-hero fr-rewards-hero"><span>REWARDS WALLET BALANCE</span><b>{money(rewardsBalance)}</b><small>Separate from your main AED Wallet</small></div><div className="fr-panel fr-form-panel"><PanelTitle title="Move rewards to AED Wallet"/><form className="fr-inline-form" onSubmit={transferRewards}><label className="fr-field">Amount in AED<input type="number" min="0.01" step="0.01" required value={rewardMove.amount_aed} onChange={e=>setField(setRewardMove,'amount_aed',e.target.value)}/></label><label className="fr-field">6-digit wallet passcode<input type="password" inputMode="numeric" maxLength="6" value={rewardMove.passcode} onChange={e=>setField(setRewardMove,'passcode',e.target.value)} required/></label><button className="fr-primary" disabled={busy}>Move to AED Wallet</button></form><PanelTitle title="Rewards activity"/><ActivityTable rows={data.rewardsLedger.map(x=>({...x,amount:x.amount_aed,entry_type:x.entry_type==='reward_credit'?'rewards_credit':'withdrawal_debit'}))}/></div>
          <div className="fr-panel fr-form-panel"><PanelTitle title="Withdraw rewards"/><p className="fr-muted">Withdrawals are reviewed by the finance team. Enter the payout details saved for your account.</p><form className="fr-form-grid" onSubmit={submitWithdrawal}><label className="fr-field">Withdrawal amount (AED)<input type="number" min="0.01" step="0.01" required value={withdraw.amount_aed} onChange={e=>setField(setWithdraw,'amount_aed',e.target.value)}/></label><label className="fr-field">Payout method<select value={withdraw.payout_method} onChange={e=>setField(setWithdraw,'payout_method',e.target.value)}><option value="botim_pay">BOTIM Pay</option><option value="uae_bank">UAE bank transfer</option></select></label>{withdraw.payout_method==='botim_pay'?<label className="fr-field">BOTIM mobile number<input value={withdraw.mobile_number} onChange={e=>setField(setWithdraw,'mobile_number',e.target.value)} required/></label>:<><label className="fr-field">Bank name<input value={withdraw.bank_name} onChange={e=>setField(setWithdraw,'bank_name',e.target.value)} required/></label><label className="fr-field">Account holder name<input value={withdraw.account_holder_name} onChange={e=>setField(setWithdraw,'account_holder_name',e.target.value)} required/></label><label className="fr-field">IBAN<input value={withdraw.iban} onChange={e=>setField(setWithdraw,'iban',e.target.value)} required/></label></>}<label className="fr-field">Wallet passcode<input type="password" inputMode="numeric" maxLength="6" value={withdraw.passcode} onChange={e=>setField(setWithdraw,'passcode',e.target.value)} required/></label><button className="fr-primary" disabled={busy}>Request withdrawal</button></form></div></>}
        {tab==='add-money'&&<><SectionIntro title="Add Money" text="Choose bank transfer or cash deposit. Select one bank to view only that bank's payment instructions."/><div className="fr-panel fr-form-panel"><form className="fr-form-grid" onSubmit={submitDeposit}><label className="fr-field">Amount (AED)<input type="number" min="100" max="5000" step="0.01" required value={deposit.amount} onChange={e=>setField(setDeposit,'amount',e.target.value)}/></label><label className="fr-field">Payment method<select value={deposit.deposit_method} onChange={e=>setField(setDeposit,'deposit_method',e.target.value)}><option value="bank_transfer">Bank transfer</option><option value="cash_deposit">Cash deposit</option></select></label><label className="fr-field fr-span-2">Select bank<select required value={deposit.payment_option} onChange={e=>setField(setDeposit,'payment_option',e.target.value)}><option value="">Choose a bank</option>{data.depositPaymentMethods.filter(m=>m.method_code==='bank_transfer').map(m=><option key={m.id} value={m.display_name}>{m.display_name}</option>)}</select></label><div className="fr-span-2">{(()=>{const bank=data.depositPaymentMethods.find(m=>m.method_code==='bank_transfer'&&m.display_name===deposit.payment_option);return bank?<div className="fr-bank-instructions"><b>{bank.display_name}</b>{bank.bank_name&&<span>Bank: {bank.bank_name}</span>}{bank.account_holder_name&&<span>Account holder: {bank.account_holder_name}</span>}{bank.account_number&&<span>Account number: {bank.account_number}</span>}{bank.iban&&<span>IBAN: {bank.iban}</span>}{bank.swift_code&&<span>SWIFT: {bank.swift_code}</span>}{bank.branch_name&&<span>Branch: {bank.branch_name}</span>}{deposit.deposit_method==='cash_deposit'?<p>Visit this bank branch and deposit cash in AED to the account shown above. Keep the cash deposit slip/reference number.</p>:<p>Transfer AED to this account. Use the bank/payment reference when submitting your request.</p>}<div className="fr-inline-form">{[bank.account_number,bank.iban].filter(Boolean).map((v,i)=><button type="button" className="fr-secondary" key={i} onClick={()=>navigator.clipboard?.writeText(v)}>Copy {v===bank.iban?'IBAN':'account number'}</button>)}</div></div>:<p className="fr-form-note">Select a bank to view its payment details.</p>})()}</div><label className="fr-field fr-span-2">Payment reference number<input required value={deposit.payment_reference} onChange={e=>setField(setDeposit,'payment_reference',e.target.value)} placeholder="Enter bank transfer / cash deposit reference"/></label><p className="fr-form-note">Do not upload a receipt. Keep your payment reference for verification. Deposits are available after KYC approval.</p><button className="fr-primary" disabled={busy||!approved||!deposit.payment_option}>Submit deposit request</button>{!approved&&<p className="fr-muted">Complete KYC approval before submitting a deposit.</p>}</form></div><div className="fr-panel"><PanelTitle title="Deposit history"/><SimpleTable rows={data.deposits} columns={[['amount',v=>money(v)],['deposit_method'],['payment_option'],['payment_reference'],['status',status],['created_at',dateText]]}/></div></>}
        {tab==='beneficiaries'&&<><SectionIntro title="Beneficiaries" text="Save recipient bank accounts, mobile wallets or cash-pickup details."/><div className="fr-panel fr-form-panel">{!approved?<div className="fr-callout"><ShieldCheck/><div><b>KYC approval required</b><p>Beneficiary management unlocks after your identity is approved.</p></div></div>:<form className="fr-form-grid" onSubmit={submitBeneficiary}><label className="fr-field">Destination country<select value={beneficiary.country_code} onChange={e=>{const c={IN:['India','INR'],PK:['Pakistan','PKR'],NP:['Nepal','NPR'],BD:['Bangladesh','BDT'],LK:['Sri Lanka','LKR'],CN:['China','CNY'],VN:['Vietnam','VND'],TH:['Thailand','THB'],MY:['Malaysia','MYR'],SG:['Singapore','SGD'],ES:['Spain','EUR'],IT:['Italy','EUR'],FR:['France','EUR'],DE:['Germany','EUR'],NL:['Netherlands','EUR'],GB:['United Kingdom','GBP'],US:['United States','USD'],CA:['Canada','CAD'],AU:['Australia','AUD']}[e.target.value];setBeneficiary(v=>({...v,country_code:e.target.value,country_name:c[0],payout_currency:c[1],payout_method:'bank_account',bank_name:'',bank_account_reference:'',iban:'',mobile_number:'',routing_code:'',branch_name:'',city:'',account_type:''}));}}>{[['IN','India'],['PK','Pakistan'],['NP','Nepal'],['BD','Bangladesh'],['LK','Sri Lanka'],['CN','China'],['VN','Vietnam'],['TH','Thailand'],['MY','Malaysia'],['SG','Singapore'],['ES','Spain'],['IT','Italy'],['FR','France'],['DE','Germany'],['NL','Netherlands'],['GB','United Kingdom'],['US','United States'],['CA','Canada'],['AU','Australia']].map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label><label className="fr-field">Payout method<select value={beneficiary.payout_method} onChange={e=>setBeneficiary(v=>({...v,payout_method:e.target.value,bank_name:'',bank_account_reference:'',iban:'',mobile_number:'',routing_code:'',branch_name:'',city:'',account_type:''}))}>{(PAYOUT_METHODS_BY_COUNTRY[beneficiary.country_code]||[['bank_account','Bank transfer']]).map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label><label className="fr-field">Beneficiary full name<input required value={beneficiary.recipient_name} onChange={e=>setField(setBeneficiary,'recipient_name',e.target.value)}/></label>{beneficiary.payout_method==='bank_account'&&<><label className="fr-field">Search bank<input required list={"beneficiary-banks-"+beneficiary.country_code} autoComplete="off" value={beneficiary.bank_name} onChange={e=>setField(setBeneficiary,'bank_name',e.target.value)} placeholder="Type bank name, e.g. HDFC"/><datalist id={"beneficiary-banks-"+beneficiary.country_code}>{(BANKS_BY_COUNTRY[beneficiary.country_code]||[]).map(name=><option value={name} key={name}/>)}</datalist></label><label className="fr-field">Account number<input required value={beneficiary.bank_account_reference} onChange={e=>setField(setBeneficiary,'bank_account_reference',e.target.value)}/></label>{beneficiary.country_code!=='IN'&&<label className="fr-field">IBAN (if applicable)<input value={beneficiary.iban} onChange={e=>setField(setBeneficiary,'iban',e.target.value)}/></label>}{beneficiary.country_code==='IN'&&<label className="fr-field">IFSC code<input required value={beneficiary.routing_code} onChange={e=>setField(setBeneficiary,'routing_code',e.target.value)} placeholder="e.g. HDFC0001234"/></label>}{beneficiary.country_code!=='IN'&&<label className="fr-field">SWIFT / routing code (if required)<input value={beneficiary.routing_code} onChange={e=>setField(setBeneficiary,'routing_code',e.target.value)}/></label>}<label className="fr-field">Branch name<input value={beneficiary.branch_name} onChange={e=>setField(setBeneficiary,'branch_name',e.target.value)}/></label><label className="fr-field">City<input required value={beneficiary.city} onChange={e=>setField(setBeneficiary,'city',e.target.value)}/></label><label className="fr-field">Account type<select required value={beneficiary.account_type} onChange={e=>setField(setBeneficiary,'account_type',e.target.value)}><option value="">Select account type</option><option>Savings</option><option>Current</option></select></label></>}{beneficiary.payout_method==='upi'&&<label className="fr-field">UPI ID<input required value={beneficiary.mobile_number} onChange={e=>setField(setBeneficiary,'mobile_number',e.target.value)} placeholder="name@bank"/></label>}{WALLET_PAYOUT_METHODS.has(beneficiary.payout_method)&&<label className="fr-field">Registered mobile number<input type="tel" required value={beneficiary.mobile_number} onChange={e=>setField(setBeneficiary,'mobile_number',e.target.value)} placeholder="Enter wallet-linked mobile number"/></label>}<p className="fr-form-note">Payout options are subject to Remitly Business route availability and beneficiary verification. Selecting a method does not guarantee that the route is currently available.</p><button className="fr-primary" disabled={busy}>Save beneficiary</button></form>}</div><div className="fr-panel"><PanelTitle title="Saved beneficiaries"/>{data.beneficiaries.length===0?<Empty text="No beneficiaries saved yet."/>:<div className="fr-beneficiary-list">{data.beneficiaries.map(b=><div key={b.id}><span className="fr-avatar">{b.country_code}</span><div><b>{b.recipient_name}</b><small>{b.country_name} · {PAYOUT_METHOD_LABELS[b.payout_method]||b.payout_method.replaceAll('_',' ')}</small></div><strong>{b.payout_currency}</strong></div>)}</div>}</div></>}
        {tab==='wallet-transfer'&&<><SectionIntro title="Wallet transfers" text="Send AED locally to another verified Flash Remit customer using their registered mobile number."/><div className="fr-panel fr-wallet-balance"><span>Available AED wallet balance</span><strong>{money(mainBalance)}</strong><small>Only posted and available wallet funds are included.</small></div><div className="fr-panel fr-form-panel"><form className="fr-form-grid" onSubmit={submitWalletTransfer}><label className="fr-field">Recipient mobile number<input type="tel" required value={walletTransfer.mobile} onChange={e=>{setField(setWalletTransfer,'mobile',e.target.value);setWalletRecipient(null);}} placeholder="+971…"/></label><button type="button" className="fr-secondary" disabled={busy||walletRecipientLoading||!walletTransfer.mobile.trim()} onClick={fetchWalletRecipient}>{walletRecipientLoading?'Searching…':'Fetch recipient details'}</button>{walletRecipient&&<div className="fr-callout fr-recipient-confirm"><div><b>Verify recipient before sending</b><p><strong>Customer name:</strong> {walletRecipient.customer_name||'Not available'}</p><p><strong>Mobile number:</strong> {walletRecipient.mobile_number||'Not available'}</p><p><strong>Customer ID:</strong> {walletRecipient.customer_id||'Not available'}</p><p><strong>Username:</strong> {walletRecipient.username||'Not set'}</p><p><strong>Wallet created:</strong> {walletRecipient.wallet_created_at?dateText(walletRecipient.wallet_created_at):'Not available'}</p></div></div>}<label className="fr-field">Amount (AED)<input type="number" min="0.01" step="0.01" required value={walletTransfer.amount} onChange={e=>setField(setWalletTransfer,'amount',e.target.value)}/></label><label className="fr-field">6-digit wallet passcode<input type="password" inputMode="numeric" maxLength="6" required value={walletTransfer.passcode} onChange={e=>setField(setWalletTransfer,'passcode',e.target.value)}/></label><p className="fr-form-note">Transfers are processed securely by the existing wallet RPC. Confirm the recipient's mobile number before sending.</p><button className="fr-primary" disabled={busy||!approved||data.wallet?.status!=='active'||!walletRecipient||walletRecipient.lookupMobile!==walletTransfer.mobile.trim()}>Send AED</button>{!approved&&<p className="fr-muted">KYC approval is required.</p>}</form></div><div className="fr-panel"><PanelTitle title="Local wallet transfer history"/><SimpleTable rows={data.walletTransfers.map(t=>({...t,activity:t.sender_user_id===user.id?'Sent to '+(t.recipient_name||'Customer'):'Received from '+(t.sender_name||'Customer')}))} columns={[['activity'],['amount',v=>money(v)],['status',status],['created_at',dateText]]}/></div></>}
        {tab==='buy-aed'&&<><SectionIntro title="Buy AED with INR" text="Pay from India using an enabled payment method. Once the INR payment is verified, the AED amount is credited to your Flash Remit AED Wallet."/>
          {!approved?<div className="fr-callout"><ShieldCheck/><div><b>KYC approval required</b><p>Complete identity verification before placing a Buy AED order.</p></div></div>:!data.buyAedSettings?.is_enabled?<div className="fr-callout"><Clock3/><div><b>Buy AED is temporarily unavailable</b><p>Please check again later.</p></div></div>:<div className="fr-panel fr-form-panel">
            <div className="fr-buy-rate"><span>Current Buy AED rate</span><b>1 AED = {Number(data.buyAedSettings.inr_per_aed).toFixed(4)} INR</b><small>Indicative order rate. Locked when you submit your request.</small></div>
            {data.buyAedMethods.map(m=><div className="fr-bank-instructions" key={m.id}><b>{m.bank_name}</b><span>Account holder: {m.account_holder_name}</span><span>Account number: {m.account_number}</span><span>IFSC: {m.ifsc}</span>{m.branch_name&&<span>Branch: {m.branch_name}</span>}{m.payment_instructions&&<p>{m.payment_instructions}</p>}</div>)}
            {data.buyAedSettings.payment_instructions&&<p className="fr-muted">{data.buyAedSettings.payment_instructions}</p>}
            <form className="fr-form-grid" onSubmit={submitBuyAed}>
              <label className="fr-field">Sender name (as per Indian bank)<input required value={buyAed.sender_name} onChange={e=>setField(setBuyAed,'sender_name',e.target.value)}/></label>
              <label className="fr-field">INR amount<input type="number" min="1" step="0.01" required value={buyAed.inr_amount} onChange={e=>setField(setBuyAed,'inr_amount',e.target.value)}/></label>
              <label className="fr-field">Payment date<input type="date" required value={buyAed.transfer_date} onChange={e=>setField(setBuyAed,'transfer_date',e.target.value)}/></label>
              <label className="fr-field">Payment method<select value={buyAed.payment_method} onChange={e=>setField(setBuyAed,'payment_method',e.target.value)}><option value="upi">UPI</option><option value="imps">IMPS</option><option value="bank_transfer">Bank transfer</option><option value="cash_deposit">Cash deposit</option></select></label>
              <label className="fr-field">Indian bank used for payment<input required value={buyAed.bank_name} onChange={e=>setField(setBuyAed,'bank_name',e.target.value)} placeholder="Your sending bank"/></label>
              <label className="fr-field">Payment reference<input value={buyAed.payment_reference} onChange={e=>setField(setBuyAed,'payment_reference',e.target.value)}/></label>
              <div className="fr-buy-estimate"><span>Estimated AED to wallet</span><b>{money(Number(buyAed.inr_amount||0)/Number(data.buyAedSettings.inr_per_aed||1))}</b></div>
              <p className="fr-form-note">Your order remains pending until the finance team verifies the INR payment and available company remittance pool.</p>
              <button className="fr-primary" disabled={busy}>Submit Buy AED request</button>
            </form>
          </div>}
          <div className="fr-panel"><PanelTitle title="Buy AED order history"/><SimpleTable rows={data.buyAedOrders} columns={[[ 'inr_amount',v=>'INR '+Number(v||0).toLocaleString('en-IN')],['aed_amount',v=>money(v)],['inr_per_aed',v=>Number(v||0).toFixed(4)],['payment_method'],['status',status],['created_at',dateText]]}/></div>
        </>}
        {tab==='transfers'&&<><SectionIntro title="Send Money Internationally" text="Request a server-calculated payout quote, review the locked amount and confirm securely. Payouts are processed manually by our operations team."/>
          {REMITTANCE_BOOKING_ENABLED?<div className="fr-panel fr-form-panel">
            <PanelTitle title="Create an international transfer quote"/>
            {!approved?<div className="fr-callout"><ShieldCheck/><div><b>KYC approval required</b><p>Your latest identity verification must be approved before requesting a payout quote.</p></div></div>:data.wallet?.status!=='active'?<div className="fr-callout"><Wallet/><div><b>Active AED wallet required</b><p>Your AED wallet must be active and have enough available funds when you confirm.</p></div></div>:<form className="fr-form-grid" onSubmit={requestRemittanceQuote}>
              <label className="fr-field">Beneficiary<select required value={remitForm.beneficiary_id} onChange={e=>{const b=data.beneficiaries.find(x=>x.id===e.target.value);const amt=Number(remitForm.amount_aed);const eligible=!!b&&['IN','PK'].includes(String(b.country_code||'').toUpperCase())&&((String(b.country_code||'').toUpperCase()==='IN'&&String(b.payout_currency||'').toUpperCase()==='INR')||(String(b.country_code||'').toUpperCase()==='PK'&&String(b.payout_currency||'').toUpperCase()==='PKR'))&&Number.isFinite(amt)&&amt>=1100&&amt<=5000;setRemitForm(v=>({...v,beneficiary_id:e.target.value,reward_mode:eligible?v.reward_mode:'none'}));setRemitQuote(null);}}><option value="">Choose a saved beneficiary</option>{data.beneficiaries.map(b=><option key={b.id} value={b.id}>{b.recipient_name} · {b.country_name} · {b.payout_currency}</option>)}</select></label>
              <label className="fr-field">Send amount (AED)<input type="number" min="100" max="5000" step="0.01" required value={remitForm.amount_aed} onChange={e=>{const amount=Number(e.target.value);const b=data.beneficiaries.find(x=>x.id===remitForm.beneficiary_id);const country=String(b?.country_code||'').toUpperCase();const currency=String(b?.payout_currency||'').toUpperCase();const eligible=!!b&&((country==='IN'&&currency==='INR')||(country==='PK'&&currency==='PKR'))&&Number.isFinite(amount)&&amount>=1100&&amount<=5000;setRemitForm(v=>({...v,amount_aed:e.target.value,reward_mode:eligible?v.reward_mode:'none'}));setRemitQuote(null);}} placeholder="100–5,000"/></label>
              {isRewardEligible?<label className="fr-field">Reward option<select value={remitForm.reward_mode} onChange={e=>{setRemitForm(v=>({...v,reward_mode:e.target.value}));setRemitQuote(null);}}><option value="none">No reward</option><option value="extra_currency">Add extra INR / PKR to beneficiary</option><option value="aed_cashback">AED cashback to Rewards Wallet</option></select></label>:<p className="fr-form-note fr-span-2">No reward applies to this transfer. Flash Remit will automatically continue with the standard payout amount.</p>}
              <p className="fr-form-note">The payout rate is taken from the currently published admin-approved rate card. Your final rate, recipient amount and fee are calculated on the server. Quotes expire within five minutes. The market reference rate is not a guaranteed payout rate.</p>
              <button className="fr-primary" disabled={busy||data.beneficiaries.length===0}>Get secure payout quote</button>
            </form>}
            <div className="fr-wallet-hero fr-remit-available-balance"><span>AVAILABLE AED WALLET BALANCE</span><b>{money(mainBalance)}</b><small>Calculated from posted wallet entries. Final balance and sufficient funds are checked securely again when you confirm.</small></div>
            {remitQuote&&<div className="fr-quote-card">
              <PanelTitle title="Your locked payout quote"/>
              {selectedRemitBeneficiary&&<div className="fr-invoice-details">
                <div className="fr-invoice-details-head"><div><b>Beneficiary details to be paid</b><small>Review these saved details before confirming.</small></div></div>
                <div className="fr-invoice-grid">
                  <div><span>Beneficiary name</span><b>{selectedRemitBeneficiary.recipient_name||'—'}</b></div>
                  <div><span>Destination</span><b>{selectedRemitBeneficiary.country_name||selectedRemitBeneficiary.country_code} · {selectedRemitBeneficiary.payout_currency}</b></div>
                  <div><span>Payout method</span><b>{PAYOUT_METHOD_LABELS[selectedRemitBeneficiary.payout_method]||String(selectedRemitBeneficiary.payout_method||'—').replaceAll('_',' ')}</b></div>
                  {selectedRemitBeneficiary.payout_method==='bank_account'?<>
                    <div><span>Bank</span><b>{selectedRemitBeneficiary.bank_name||'—'}</b></div>
                    <div><span>Account number</span><b>{selectedRemitBeneficiary.bank_account_reference||'—'}</b></div>
                    {selectedRemitBeneficiary.iban&&<div><span>IBAN</span><b>{selectedRemitBeneficiary.iban}</b></div>}
                    {selectedRemitBeneficiary.routing_code&&<div><span>IFSC / routing code</span><b>{selectedRemitBeneficiary.routing_code}</b></div>}
                    {selectedRemitBeneficiary.city&&<div><span>City</span><b>{selectedRemitBeneficiary.city}</b></div>}
                    {selectedRemitBeneficiary.branch_name&&<div><span>Branch</span><b>{selectedRemitBeneficiary.branch_name}</b></div>}
                  </>:<div><span>{selectedRemitBeneficiary.payout_method==='upi'?'UPI ID':'Registered wallet mobile / ID'}</span><b>{selectedRemitBeneficiary.mobile_number||'—'}</b></div>}
                </div>
              </div>}
              <div className="fr-metrics">
                <div className="fr-metric"><span>YOU SEND</span><b>{money(remitQuote.amount_aed)}</b></div>
                <div className="fr-metric"><span>TRANSFER FEE</span><b>{money(remitQuote.fee_aed)}</b></div>
                <div className="fr-metric"><span>TOTAL WALLET DEBIT</span><b>{money(remitQuote.total_payable_aed)}</b></div>
              </div>
              <div className="fr-quote-details"><p><b>Approved payout rate:</b> 1 AED = {Number(remitQuote.exchange_rate).toLocaleString('en-US',{maximumFractionDigits:8})} {remitQuote.payout_currency}</p><p><b>Beneficiary receives:</b> {Number(remitQuote.recipient_amount).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})} {remitQuote.payout_currency}</p><p><b>Available AED wallet balance:</b> {money(mainBalance)}</p><p><b>Quote expires:</b> {dateText(remitQuote.expires_at)}</p><p><b>Reward:</b> {remitQuote.reward_mode==='none'?'None':remitQuote.reward_mode==='extra_currency'?'Extra '+remitQuote.payout_currency+' added to beneficiary':'AED cashback to Rewards Wallet'}</p>{remitQuote.reward_mode==='extra_currency'&&<p><b>Included extra reward:</b> {Number(remitQuote.amount_aed).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})} {remitQuote.payout_currency}</p>}<p className="fr-form-note">The rate, beneficiary payout details and recipient amount are locked in this quote. The server rechecks your available wallet balance and quote expiry when you confirm. Payout is processed manually by Flash Remit operations.</p></div>
              <form className="fr-form-grid" onSubmit={confirmRemittanceQuote}>
                <label className="fr-field">6-digit wallet passcode<input type="password" inputMode="numeric" maxLength="6" required value={remitForm.passcode} onChange={e=>setRemitForm(v=>({...v,passcode:e.target.value}))}/></label>
                <div className="fr-row-actions"><button type="submit" className="fr-primary" disabled={busy||!/^\d{6}$/.test(remitForm.passcode)}>Confirm and hold funds</button><button type="button" className="fr-secondary" disabled={busy} onClick={()=>{setRemitQuote(null);setQuoteConfirmKey('');setRemitForm(v=>({...v,passcode:''}));}}>Cancel quote</button></div>
              </form>
            </div>}
          </div>:<div className="fr-callout"><Clock3/><div><b>Secure booking is being tested</b><p>Your server-calculated quote and passcode confirmation flow has been implemented. Customer booking will be enabled after end-to-end security and payout checks are complete.</p></div></div>}
          <div className="fr-panel"><PanelTitle title="Transfer history"/>{data.remittances.length===0?<Empty text="No remittances yet."/>:data.remittances.map(r=><div className="fr-transfer-row fr-transfer-row-tracked" key={r.id}><div className="fr-transfer-summary"><b><span className="fr-transfer-currency"><img src="https://flagcdn.com/w40/ae.png" alt="UAE flag" width="22" height="15" style={{display:'inline-block',objectFit:'cover',verticalAlign:'middle',marginRight:6,borderRadius:2}}/> AED {Number(r.amount_aed||0).toLocaleString('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2})}</span> · <span className="fr-transfer-currency"><img src={transferFlagUrl(r, data.beneficiaries)} alt={transferCountryName(r, data.beneficiaries)+' flag'} width="22" height="15" style={{display:'inline-block',objectFit:'cover',verticalAlign:'middle',marginRight:6,borderRadius:2}}/> {r.payout_currency}</span></b><small>{dateText(r.created_at)} · {r.remittance_reference||'Reference pending'}</small><small>{r.reward_mode==='none'?'No reward':r.reward_mode.replaceAll('_',' ')+': '+Number(r.reward_amount_local||0).toLocaleString()+' '+(r.reward_currency||'')}</small><button type="button" className="fr-transfer-details-btn" aria-expanded={expandedRemittance===r.id} onClick={()=>setExpandedRemittance(v=>v===r.id?null:r.id)}>{expandedRemittance===r.id?'Hide details':'View details'} <span>{expandedRemittance===r.id?'−':'+'}</span></button></div><div className="fr-transfer-status">{status(r.status)}{['pending','processing'].includes(r.status)&&<div className="fr-row-actions"><input placeholder="Reason (min 5 chars)" value={requestReason[r.id]||''} onChange={e=>setRequestReason(v=>({...v,[r.id]:e.target.value}))}/><button onClick={()=>requestAction('cancel',r.id)} disabled={busy}>Request cancellation</button><button onClick={()=>requestAction('refund',r.id)} disabled={busy}>Request refund</button></div>}</div>{expandedRemittance===r.id&&<><RemittanceProgress status={r.status} createdAt={r.created_at} processedAt={r.processed_at} completedAt={r.completed_at}/><div className="fr-invoice-details">
              <div className="fr-invoice-details-head"><div><b>Full transfer details</b><small>{r.transaction_environment==='test'?'TEST MODE · No real money moved':'Transaction receipt'}</small></div><button type="button" className="fr-primary fr-invoice-download" onClick={()=>downloadTransferInvoice(r)}>Download PDF invoice</button></div>
              <div className="fr-invoice-grid">
                <div><span>Reference</span><b>{r.remittance_reference||r.id}</b></div>
                <div><span>Transfer date &amp; time (UAE)</span><b>{new Intl.DateTimeFormat('en-AE',{timeZone:'Asia/Dubai',dateStyle:'medium',timeStyle:'short'}).format(new Date(r.created_at))+' GST'}</b></div>
                <div><span>Sender home country / nationality</span><b>{r.sender_nationality_snapshot||'Not recorded'}</b></div>
                <div><span>Destination country</span><b>{r.country_name_snapshot||'Not recorded'}</b></div>
                <div><span>Beneficiary</span><b>{r.recipient_name_snapshot||'Not recorded'}</b></div>
                <div><span>Payout method</span><b>{String(r.payout_method_snapshot||'Not recorded').replaceAll('_',' ')}</b></div>
                <div><span>Bank</span><b>{r.bank_name_snapshot||'Not applicable / not recorded'}</b></div>
                <div><span>Account number</span><b>{r.bank_account_reference_snapshot||'Not recorded'}</b></div>
                <div><span>IBAN</span><b>{r.iban_snapshot||'Not recorded'}</b></div>
                <div><span>SWIFT / BIC</span><b>{r.swift_bic_snapshot||'Not recorded'}</b></div>
                <div><span>IFSC / routing code</span><b>{r.routing_code_snapshot||'Not recorded'}</b></div>
                <div><span>Branch / city</span><b>{[r.branch_name_snapshot,r.city_snapshot].filter(Boolean).join(' · ')||'Not recorded'}</b></div>
                <div><span>Account type</span><b>{r.account_type_snapshot||'Not recorded'}</b></div>
                <div><span>Mobile wallet number</span><b>{r.mobile_number_snapshot||'Not applicable / not recorded'}</b></div>
              </div>
              {!r.invoice_snapshot_at&&<p className="fr-invoice-note">This is an older transfer. Beneficiary bank details were not saved as a transfer-time snapshot, so they are not substituted with potentially changed current details.</p>}
              <div className="fr-invoice-amounts">
                <div><span>Transfer amount</span><b>{money(r.amount_aed)}</b></div>
                <div><span>Service fee (incl. VAT)</span><b>{money(r.fee_aed)}</b></div>
                <div><span>Total paid / payable</span><b>{money(r.total_payable_aed)}</b></div>
                <div><span>Exchange rate</span><b>1 AED = {Number(r.exchange_rate||0).toLocaleString('en-US',{maximumFractionDigits:8})} {r.payout_currency}</b></div>
                <div><span>Destination amount</span><b>{Number(r.recipient_amount||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})} {r.payout_currency}</b></div>
                {Number(r.fee_aed||0)>0&&<div><span>VAT included (5%)</span><b>{money(Number(r.fee_aed)*5/105)}</b></div>}
              </div>
            </div></>}</div>)}</div></>}
        {tab==='profile'&&<><SectionIntro title="My Profile" text="Your account details, customer identity and security settings."/><div className="fr-panel fr-profile-identity"><div className="fr-profile-avatar">{(data.profile?.full_name||user.email||'F').slice(0,1).toUpperCase()}</div><div><b>{data.profile?.full_name||'Flash Remit customer'}</b><small>{user.email}</small></div></div><div className="fr-panel fr-form-panel"><div className="fr-support-customer-id"><span>Permanent Customer ID</span><b>{data.profile?.customer_id||'Pending assignment'}</b><small>This ID is assigned to your account and is not generated from your mobile number.</small></div><form className="fr-form-grid" onSubmit={saveProfile}><label className="fr-field">Username<input required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]{3,24}" autoComplete="username" value={profileUsername} onChange={e=>setProfileUsername(e.target.value.toLowerCase())} placeholder="Choose a unique username"/><small>3–24 letters, numbers or underscores.</small></label><label className="fr-field">Full name<input value={data.profile?.full_name||''} readOnly/></label><label className="fr-field">Registered phone<input value={data.profile?.phone||''} readOnly/></label><label className="fr-field">Email<input value={user.email||''} readOnly/></label><button className="fr-primary" disabled={busy}>Save username</button></form></div><div className="fr-panel fr-form-panel"><PanelTitle title="Set or update wallet passcode"/><form className="fr-inline-form" onSubmit={savePasscode}><label className="fr-field">New 6-digit passcode<input type="password" inputMode="numeric" maxLength="6" required value={passcode} onChange={e=>setPasscode(e.target.value)}/></label><button className="fr-secondary" disabled={busy}>Save passcode</button></form></div></>}
        {tab==='demo-transfers'&&<DemoTransferPanel user={user} mode="customer"/>}
        {tab==='support'&&<><SectionIntro title="Support centre" text="Get help with your account or a transfer. Transfer-related questions can be sent directly to our WhatsApp support team."/>
          <div className="fr-panel fr-form-panel">
            <PanelTitle title="WhatsApp transfer support"/>
            <p>Choose the reason for contacting us. WhatsApp will open with a message already prepared using your Flash Remit customer details.</p>
            <div className="fr-support-customer-id"><span>Your Flash Remit customer ID</span><b>{customerId}</b><small>Permanent ID assigned to your account. Contact support if you believe it is missing.</small></div>
            <div className="fr-support-actions">
              {[
                ['Incorrect amount sent','I sent an incorrect amount and need help correcting my transfer.'],
                ['Change my transaction','I want to make changes to my transaction.'],
                ['Cancel my transfer','I would like to request cancellation of my transfer.'],
                ['Other transfer issue','I have another transfer-related issue.']
              ].map(([label,reason])=><a key={label} className="fr-primary fr-whatsapp-link" href={whatsappSupportUrl(reason)} target="_blank" rel="noopener noreferrer">{label}</a>)}
            </div>
            <label className="fr-field">Include a recent transfer (optional)<select id="fr-support-transfer" defaultValue=""><option value="">No specific transfer</option>{data.remittances.map(r=><option key={r.id} value={r.id}>{r.remittance_reference||'Reference pending'} · {money(r.amount_aed)} · {r.payout_currency}</option>)}</select></label>
            <div className="fr-support-actions">
              {['Incorrect amount sent','Change my transaction','Cancel my transfer','Other transfer issue'].map(reason=><button key={reason} type="button" className="fr-secondary" onClick={()=>{const el=document.getElementById('fr-support-transfer');const transfer=data.remittances.find(r=>r.id===el?.value)||null;window.open(whatsappSupportUrl(reason,transfer),'_blank','noopener,noreferrer');}}>{reason} — WhatsApp</button>)}
            </div>
          </div>
          <div className="fr-panel fr-form-panel"><PanelTitle title="Submit a support ticket"/><form className="fr-form-grid" onSubmit={submitSupport}><label className="fr-field">Subject<input minLength="4" maxLength="140" required value={support.subject} onChange={e=>setField(setSupport,'subject',e.target.value)}/></label><label className="fr-field">Category<select value={support.category} onChange={e=>setField(setSupport,'category',e.target.value)}>{['account','kyc','deposit','wallet','transfer','beneficiary','technical','other'].map(x=><option key={x} value={x}>{x}</option>)}</select></label><label className="fr-field fr-span-2">Describe the issue<textarea minLength="10" maxLength="5000" required rows="5" value={support.description} onChange={e=>setField(setSupport,'description',e.target.value)}/></label><button className="fr-primary" disabled={busy}>Submit support ticket</button></form></div><div className="fr-panel"><PanelTitle title="Your support tickets"/>{data.tickets.length===0?<Empty text="No support tickets."/>:data.tickets.map(t=><div className="fr-ticket" key={t.id}><div><b>{t.subject}</b><small>{t.category} · {dateText(t.created_at)}</small>{t.staff_reply&&<p>Team reply: {t.staff_reply}</p>}</div>{status(t.status)}</div>)}</div></>}
        </>}
      </div>
    </main>
  </div>;
}

function transferFlagUrl(remittance, beneficiaries){
 const code=beneficiaries.find(b=>b.id===remittance.beneficiary_id)?.country_code||'';
 const flags={IN:'in',PK:'pk',NP:'np',BD:'bd',LK:'lk',CN:'cn',VN:'vn',TH:'th',MY:'my',SG:'sg',ES:'es',IT:'it',FR:'fr',DE:'de',NL:'nl',GB:'gb',US:'us',CA:'ca',AU:'au'};
 const currencies={INR:'in',PKR:'pk',NPR:'np',BDT:'bd',LKR:'lk',CNY:'cn',VND:'vn',THB:'th',MYR:'my',SGD:'sg',GBP:'gb',USD:'us',CAD:'ca',AUD:'au',EUR:'eu'};
 const flag=flags[code]||currencies[remittance.payout_currency]||'un';
 return 'https://flagcdn.com/w40/'+flag+'.png';
}
function transferCountryName(remittance, beneficiaries){
 const code=beneficiaries.find(b=>b.id===remittance.beneficiary_id)?.country_code||'';
 const names={IN:'India',PK:'Pakistan',NP:'Nepal',BD:'Bangladesh',LK:'Sri Lanka',CN:'China',VN:'Vietnam',TH:'Thailand',MY:'Malaysia',SG:'Singapore',ES:'Spain',IT:'Italy',FR:'France',DE:'Germany',NL:'Netherlands',GB:'United Kingdom',US:'United States',CA:'Canada',AU:'Australia'};
 return names[code]||({INR:'India',PKR:'Pakistan',NPR:'Nepal',BDT:'Bangladesh',LKR:'Sri Lanka',CNY:'China',VND:'Vietnam',THB:'Thailand',MYR:'Malaysia',SGD:'Singapore',GBP:'United Kingdom',USD:'United States',CAD:'Canada',AUD:'Australia'}[remittance.payout_currency]||'Destination');
}
function transferFlag(remittance, beneficiaries){
 const code=beneficiaries.find(b=>b.id===remittance.beneficiary_id)?.country_code||'';
 const flags={IN:'🇮🇳',PK:'🇵🇰',NP:'🇳🇵',BD:'🇧🇩',LK:'🇱🇰',CN:'🇨🇳',VN:'🇻🇳',TH:'🇹🇭',MY:'🇲🇾',SG:'🇸🇬',ES:'🇪🇸',IT:'🇮🇹',FR:'🇫🇷',DE:'🇩🇪',NL:'🇳🇱',GB:'🇬🇧',US:'🇺🇸',CA:'🇨🇦',AU:'🇦🇺'};
 return flags[code]||({INR:'🇮🇳',PKR:'🇵🇰',NPR:'🇳🇵',BDT:'🇧🇩',LKR:'🇱🇰',CNY:'🇨🇳',VND:'🇻🇳',THB:'🇹🇭',MYR:'🇲🇾',SGD:'🇸🇬',GBP:'🇬🇧',USD:'🇺🇸',CAD:'🇨🇦',AUD:'🇦🇺'}[remittance.payout_currency]||'🌍');
}

function SectionIntro({title,text}){return <div className="fr-page-intro"><h2>{title}</h2><p>{text}</p></div>}
function PanelTitle({title}){return <div className="fr-panel-title"><h3>{title}</h3></div>}
function Empty({text}){return <div className="fr-empty">{text}</div>}
function ActivityTable({rows,transfers=[]}){const byId=new Map(transfers.map(t=>[t.id,t]));return rows.length===0?<Empty text="No wallet activity yet."/>:<div className="fr-table-wrap"><table className="fr-table"><thead><tr><th>Activity</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>{rows.map((r,i)=>{const transfer=r.reference_type==='wallet_transfer'?byId.get(r.reference_id):null;const label=transfer?(r.entry_type==='transfer_debit'?'Wallet transfer sent to '+(transfer.recipient_name||'Flash Remit customer'):'Wallet transfer received from '+(transfer.sender_name||'Flash Remit customer')):String(r.description||r.entry_type||'Wallet entry').replaceAll('_',' ');return <tr key={r.id||i}><td>{label}</td><td className={signed(r.entry_type)>0?'fr-positive':'fr-negative'}>{signed(r.entry_type)>0?'+':'−'}{money(r.amount)}</td><td>{String(r.status||'posted').replaceAll('_',' ')}</td><td>{dateText(r.created_at)}</td></tr>})}</tbody></table></div>}
function SimpleTable({rows,columns}){return rows.length===0?<Empty text="Nothing to display yet."/>:<div className="fr-table-wrap"><table className="fr-table"><thead><tr>{columns.map(([k])=><th key={k}>{k.replaceAll('_',' ')}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={r.id||i}>{columns.map(([k,fmt])=><td key={k}>{fmt?fmt(r[k]):r[k]||'—'}</td>)}</tr>)}</tbody></table></div>}
