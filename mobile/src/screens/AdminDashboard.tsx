import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet,
  Switch, Text, TextInput, View
} from 'react-native';
import { supabase } from '../lib/supabase';

type Section = 'overview'|'customers'|'kyc'|'deposits'|'remittances'|'rates'|'cancellations'|'refunds'|'withdrawals'|'buy-aed'|'support'|'treasury'|'rewards';
type Row = Record<string, any> & { id: string };
const MENU: {key:Section;label:string}[] = [
  {key:'overview',label:'Overview'},{key:'customers',label:'Customer directory'},
  {key:'kyc',label:'KYC review'},{key:'deposits',label:'Deposits'},
  {key:'remittances',label:'Send Money Internationally'},{key:'rates',label:'Publish & Manage Rates'},{key:'cancellations',label:'Cancellations'},
  {key:'refunds',label:'Refunds'},{key:'withdrawals',label:'Withdrawals'},
  {key:'buy-aed',label:'Buy AED'},{key:'support',label:'Customer support'},
  {key:'treasury',label:'Company treasury'},{key:'rewards',label:'Rewards offer'}
];
const TABLES = ['profiles','kyc_applications','deposit_requests','remittance_requests','remittance_cancellation_requests','refund_requests','customer_withdrawal_requests','buy_aed_orders','buy_aed_settings','support_tickets','remittance_reward_promotion','remittance_rate_cards'];
const money = (v:any) => 'AED ' + Number(v||0).toLocaleString('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2});
const dateText = (v:any) => v ? new Date(v).toLocaleString() : '—';
const labelText = (v:any) => String(v ?? 'pending').replaceAll('_',' ');
const pending = (rows:Row[], status:string) => rows.filter(x=>x.status===status).length;

export default function AdminDashboard({email,role,onSignOut}:{email:string;role:string;onSignOut:()=>void}) {
  const [section,setSection]=useState<Section>('overview');
  const [menuOpen,setMenuOpen]=useState(false);
  const [rows,setRows]=useState<Record<string,Row[]>>({});
  const [loading,setLoading]=useState(true);
  const [refreshing,setRefreshing]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [notes,setNotes]=useState<Record<string,string>>({});
  const [confirm,setConfirm]=useState<Record<string,boolean>>({});
  const [rates,setRates]=useState<Record<string,{rate?:string;amount?:string;reference?:string}>>({});
  const [manualRateForm,setManualRateForm]=useState({currency:'INR',rate:'',validUntil:new Date(Date.now()+12*60*60*1000).toISOString().slice(0,16)});
  const [treasury,setTreasury]=useState<any>({admin_pool_balance:0,holding_balance:0});
  const [ledger,setLedger]=useState<Row[]>([]);
  const [poolWithdrawals,setPoolWithdrawals]=useState<Row[]>([]);
  const [poolForm,setPoolForm]=useState({amount:'',bank:'',accountName:'',iban:'',purpose:'',notes:''});
  const [poolRefs,setPoolRefs]=useState<Record<string,string>>({});
  const [promotion,setPromotion]=useState({enabled:false,expires_on:''});
  const [buySettings,setBuySettings]=useState({enabled:false,rate:'',instructions:''});
  const [customerEdits,setCustomerEdits]=useState<Record<string,{username?:string;customer_id?:string}>>({});

  const load=useCallback(async(silent=false)=>{
    if(!supabase)return;
    if(!silent)setLoading(true);
    setError('');
    const result=await Promise.all(TABLES.map(async table=>{
      const order=['buy_aed_settings','remittance_reward_promotion'].includes(table)?'updated_at':'created_at';
      const {data,error}=await supabase!.from(table).select('*').order(order,{ascending:false}).limit(table==='profiles'?1000:100);
      return {table,data:data||[],error:error?.message};
    }));
    const next:Record<string,Row[]>={};
    for(const item of result){next[item.table]=item.data as Row[];if(item.error)setError(v=>v||item.table+': '+item.error);}
    setRows(next);
    const [poolResult,ledgerResult,withdrawalResult]=await Promise.all([
      supabase!.rpc('admin_get_remittance_pool_balances'),
      supabase!.from('remittance_funds_ledger').select('*').order('created_at',{ascending:false}).limit(50),
      supabase!.from('company_pool_withdrawals').select('*').order('created_at',{ascending:false}).limit(50)
    ]);
    if(poolResult.error)setError(v=>v||'Company treasury: '+poolResult.error.message);else if(poolResult.data?.[0])setTreasury(poolResult.data[0]);
    if(ledgerResult.error)setError(v=>v||'Treasury ledger: '+ledgerResult.error.message);else setLedger((ledgerResult.data||[]) as Row[]);
    if(withdrawalResult.error)setError(v=>v||'Company withdrawals: '+withdrawalResult.error.message);else setPoolWithdrawals((withdrawalResult.data||[]) as Row[]);
    const p=next.remittance_reward_promotion?.[0];
    if(p)setPromotion({enabled:!!p.enabled,expires_on:p.expires_at?new Date(p.expires_at).toISOString().slice(0,10):''});
    const b=next.buy_aed_settings?.[0];
    if(b)setBuySettings({enabled:!!b.is_enabled,rate:String(b.inr_per_aed||''),instructions:b.payment_instructions||''});
    setLoading(false);setRefreshing(false);
  },[]);
  useEffect(()=>{void load();},[load]);

  const act=async(fn:()=>Promise<void|boolean|{pushAccepted:boolean;pushMessage?:string}>)=>{
    setBusy(true);setError('');setMessage('');
    try{
      const result=await fn();
      const pushAccepted=typeof result==='object'&&result!==null?result.pushAccepted:result;
      const pushMessage=typeof result==='object'&&result!==null?result.pushMessage:'';
      setMessage(pushAccepted===false?(pushMessage||'Action completed, but the push notification was not accepted. The in-app notification remains available.'):'Action completed successfully.');
      await load(true);
    }catch(e:any){setError(e?.message||'Action failed. Please refresh and try again.');}
    finally{setBusy(false);}
  };
  const rpc=async(name:string,args:Record<string,any>)=>{const {error}=await supabase!.rpc(name,args);if(error)throw error;};
  const notifyCustomer=async(userId:string,title:string,body:string,eventType:string,recordId:string,route:string):Promise<{pushAccepted:boolean;pushMessage?:string}>=>{
    const {data,error}=await supabase!.functions.invoke('send-customer-push',{body:{user_id:userId,title,body,event_type:eventType,related_record_id:recordId,route}});
    if(error){
      let detail=error.message||'Push service request failed.';
      const context=(error as any).context;
      if(context&&typeof context.json==='function'){
        const payload=await context.json().catch(()=>null);
        detail=payload?.message||payload?.error||detail;
      }
      console.warn('Customer push notification failed:',detail);
      return {pushAccepted:false,pushMessage:`Action completed. Push service error: ${String(detail).slice(0,220)}. Check the in-app notification inbox.`};
    }
    const sent=Number(data?.sent||0);
    if(sent>0)return {pushAccepted:true};
    const reasons=Array.isArray(data?.errors)?data.errors.map((item:any)=>[item.code,item.message].filter(Boolean).join(': ')).join(' · '):'';
    const detail=data?.reason||reasons||'Expo did not accept a push message.';
    console.warn('Expo did not accept customer push:',data);
    return {pushAccepted:false,pushMessage:`Action completed. Push not accepted: ${String(detail).slice(0,240)}. Check the in-app notification inbox.`};
  };
  const note=(id:string)=>notes[id]||'';
  const updateNote=(id:string,value:string)=>setNotes(v=>({...v,[id]:value}));
  const updateRate=(id:string,key:'rate'|'amount'|'reference',value:string)=>setRates(v=>({...v,[id]:{...v[id],[key]:value}}));
  const rowsFor=(table:string)=>(rows[table]||[]) as Row[];
  const count=(table:string,status?:string)=>status?pending(rowsFor(table),status):rowsFor(table).length;
  const currentTitle=MENU.find(x=>x.key===section)?.label||'Overview';
  const fmtDate=(r:Row)=>dateText(r.created_at||r.submitted_at);

  const reviewKyc=(r:Row,decision:'approved'|'rejected')=>act(async()=>{
    const {data:auth}=await supabase!.auth.getUser();
    const {error}=await supabase!.from('kyc_applications').update({status:decision,reviewed_by:auth.user?.id,reviewed_at:new Date().toISOString(),admin_notes:note(r.id)||null}).eq('id',r.id);
    if(error)throw error;
    return notifyCustomer(r.user_id,decision==='approved'?'Identity verified':'KYC review update',decision==='approved'?'Your Flash Remit identity verification has been approved. Wallet services are now available.':'Your identity verification was not approved. Open Flash Remit to review the admin note.','kyc_status',r.id,'/kyc');
  });
  const reviewDeposit=(r:Row,decision:string)=>act(async()=>{
    await rpc('admin_review_deposit',{p_deposit_id:r.id,p_decision:decision,p_notes:note(r.id)||null,p_confirmed_funds:decision==='approved'&&confirm[r.id]===true});
    return notifyCustomer(r.user_id,decision==='approved'?'Deposit credited':'Deposit request update',decision==='approved'?'Your deposit has been verified and credited to your AED wallet.':decision==='rejected'?'Your deposit request was rejected. Open Flash Remit for details.':'Your deposit request is now under review.','deposit_status',r.id,'/wallet');
  });
  const processRemit=(r:Row,action:string)=>act(async()=>{
    await rpc('admin_process_remittance',{p_request_id:r.id,p_action:action,p_fee_aed:Number(r.fee_aed||0),p_exchange_rate:Number(rates[r.id]?.rate||r.exchange_rate||0)||null,p_recipient_amount:Number(rates[r.id]?.amount||r.recipient_amount||0)||null,p_remittance_reference:rates[r.id]?.reference||r.remittance_reference||null,p_notes:note(r.id)||null});
    const messages:Record<string,[string,string]>={process:['Transfer processing','Your international transfer is now being processed.'],reject:['Transfer rejected','Your transfer request was rejected and the eligible refund is being processed.'],complete:['Transfer completed','Your beneficiary payout has been marked completed.'],fail:['Transfer payout update','Your transfer payout could not be completed. Open Flash Remit for the latest details.'],refund:['Transfer refunded','Your transfer refund has been processed to your Flash Remit wallet.']};
    const [title,body]=messages[action]||['Transfer status updated','Your international transfer status has been updated.'];
    return notifyCustomer(r.user_id,title,body,'remittance_status',r.id,'/activity');
  });
  const reviewCancel=(r:Row,decision:string)=>act(async()=>{
    await rpc('admin_review_remittance_cancellation',{p_cancellation_id:r.id,p_decision:decision,p_notes:note(r.id)||null,p_confirm_payout_not_sent:confirm[r.id]===true});
    return notifyCustomer(r.user_id,'Transfer cancellation update',decision==='approved'?'Your cancellation request was approved and the refund process has started.':'Your cancellation request was not approved. Open Flash Remit for details.','remittance_cancellation',r.id,'/activity');
  });
  const reviewRefund=(r:Row,decision:string)=>act(async()=>{
    await rpc('admin_process_refund',{p_refund_request_id:r.id,p_decision:decision,p_notes:note(r.id)||null});
    return notifyCustomer(r.user_id,'Refund request update',decision==='approved'?'Your refund request has been approved.':'Your refund request was not approved. Open Flash Remit for details.','refund_status',r.id,'/activity');
  });
  const reviewWithdrawal=(r:Row,action:string)=>act(async()=>{
    await rpc('admin_process_customer_withdrawal',{p_request_id:r.id,p_action:action,p_notes:note(r.id)||null,p_payment_reference:rates[r.id]?.reference||null});
    const text=action==='paid'?'Your withdrawal has been marked as paid.':action==='approve'?'Your withdrawal request has been approved.':'Your withdrawal request was rejected.';
    return notifyCustomer(r.user_id,'Withdrawal update',text,'withdrawal_status',r.id,'/wallet');
  });
  const reviewBuyAed=(r:Row,action:string)=>act(()=>rpc('admin_process_buy_aed_order',{p_order_id:r.id,p_action:action,p_notes:note(r.id)||null}));
  const updateTicket=(r:Row,status:string)=>act(async()=>{
    const {data:auth}=await supabase!.auth.getUser();
    const {error}=await supabase!.from('support_tickets').update({status,staff_reply:note(r.id)||null,staff_replied_by:auth.user?.id,staff_replied_at:new Date().toISOString()}).eq('id',r.id);
    if(error)throw error;
  });
  const savePromotion=()=>act(()=>rpc('admin_update_reward_promotion',{p_enabled:promotion.enabled,p_expires_on:promotion.expires_on||null}));
  const saveBuySettings=()=>act(()=>rpc('admin_update_buy_aed_settings',{p_inr_per_aed:Number(buySettings.rate),p_payment_instructions:buySettings.instructions,p_enabled:buySettings.enabled}));
  const saveCustomer=(r:Row,field:'username'|'customer_id')=>act(async()=>{
    const value=(customerEdits[r.user_id]?.[field]??r[field]??'').trim();
    if(field==='username'){
      const username=value.toLowerCase();
      if(!/^[a-z0-9_]{3,24}$/.test(username))throw new Error('Username must be 3–24 letters, numbers or underscores.');
      await rpc('admin_update_customer_username',{p_user_id:r.user_id,p_username:username});
    }else await rpc('admin_update_customer_id',{p_user_id:r.user_id,p_customer_id:value});
  });
  const createPoolWithdrawal=()=>act(async()=>{
    if(Number(poolForm.amount)<=0||!poolForm.bank||!poolForm.accountName||!poolForm.iban||poolForm.purpose.trim().length<3)throw new Error('Complete all required company withdrawal fields.');
    await rpc('admin_create_company_pool_withdrawal',{p_amount_aed:Number(poolForm.amount),p_destination_bank:poolForm.bank,p_destination_account_name:poolForm.accountName,p_destination_iban:poolForm.iban,p_purpose:poolForm.purpose,p_notes:poolForm.notes||null});
    setPoolForm({amount:'',bank:'',accountName:'',iban:'',purpose:'',notes:''});
  });
  const publishRate=()=>act(async()=>{if(!manualRateForm.currency||Number(manualRateForm.rate)<=0||!manualRateForm.validUntil)throw new Error('Enter a currency, a positive rate and an expiry time.');const expiry=new Date(manualRateForm.validUntil);if(Number.isNaN(expiry.getTime())||expiry<=new Date())throw new Error('Choose an expiry time in the future.');await rpc('admin_publish_remittance_rate',{p_payout_currency:manualRateForm.currency,p_rate_aed:Number(manualRateForm.rate),p_valid_until:expiry.toISOString()});setManualRateForm(v=>({...v,rate:''}));});
  const markPoolPaid=(r:Row)=>act(async()=>{
    if(!poolRefs[r.id]?.trim())throw new Error('Enter the bank payment reference first.');
    await rpc('admin_mark_company_pool_withdrawal_paid',{p_withdrawal_id:r.id,p_payment_reference:poolRefs[r.id],p_notes:null});
  });

  const Btn=({title,onPress,secondary=false,danger=false,disabled=false}:{title:string;onPress:()=>void;secondary?:boolean;danger?:boolean;disabled?:boolean})=><Pressable disabled={disabled||busy} onPress={onPress} style={[s.button,secondary&&s.buttonSecondary,danger&&s.buttonDanger,(disabled||busy)&&s.disabled]}><Text style={[s.buttonText,secondary&&s.buttonSecondaryText,danger&&s.buttonDangerText]}>{title}</Text></Pressable>;
  const Field=({label,value,onChangeText,placeholder,keyboardType='default'}:{label:string;value:string;onChangeText:(v:string)=>void;placeholder?:string;keyboardType?:any})=><View style={s.field}><Text style={s.fieldLabel}>{label}</Text><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder||label} keyboardType={keyboardType} autoCapitalize="none" style={s.input}/></View>;
  const Status=({value}:{value:any})=><Text style={s.status}>{labelText(value).toUpperCase()}</Text>;
  const Note=({id}:{id:string})=><Field label="Review note" value={note(id)} onChangeText={v=>updateNote(id,v)} placeholder="Optional note for the customer"/>;
  const RecordCard=({children}:{children:any})=><View style={s.card}>{children}</View>;
  const SectionHeader=({title,subtitle}:{title:string;subtitle:string})=><View style={s.sectionHeader}><Text style={s.sectionTitle}>{title}</Text><Text style={s.muted}>{subtitle}</Text></View>;
  const Empty=()=> <Text style={s.empty}>No records found.</Text>;
  const list=(items:Row[],render:(r:Row)=>any)=>items.length?items.map(render):<Empty/>;
  const cards=(label:string,value:any)=><View key={label} style={s.metric}><Text style={s.metricValue}>{value}</Text><Text style={s.metricLabel}>{label}</Text></View>;

  const renderSection=()=>{
    if(section==='overview')return <><SectionHeader title="Operations overview" subtitle="Customer verification, deposits, payouts and account operations."/><View style={s.grid}>{cards('Pending KYC',count('kyc_applications','pending'))}{cards('Pending deposits',count('deposit_requests','pending'))}{cards('Pending remittances',count('remittance_requests','pending'))}{cards('Pending refunds',count('refund_requests','pending'))}{cards('Pending cancellations',count('remittance_cancellation_requests','pending'))}{cards('Open support tickets',count('support_tickets','open'))}{cards('Pending withdrawals',count('customer_withdrawal_requests','pending'))}{cards('Buy AED orders',count('buy_aed_orders','under_review'))}</View><RecordCard><Text style={s.cardTitle}>Financial controls</Text><Text style={s.muted}>Only approve deposits after independently confirming cleared funds. Confirm a payout has not been sent before approving a cancellation. Record payout references only after settlement.</Text></RecordCard></>;
    if(section==='kyc')return <><SectionHeader title="KYC review" subtitle="Review identity details and record an approval or rejection."/>{list(rowsFor('kyc_applications').filter(r=>['pending','under_review'].includes(r.status)),r=><RecordCard key={r.id}><Text style={s.cardTitle}>{r.legal_name||'Customer'}</Text><Text style={s.muted}>{r.email||'—'} · {r.mobile_number||'—'}</Text><Text style={s.small}>Emirates ID: {r.emirates_id_number||'—'}</Text><Text style={s.small}>DOB: {r.date_of_birth||'—'} · {r.nationality||'—'}</Text><Text style={s.small}>Employer: {r.employer_name||'—'} · Salary: {money(r.monthly_salary_aed)}</Text><Text style={s.small}>Submitted: {fmtDate(r)}</Text><Note id={r.id}/><View style={s.actions}><Btn title="Approve" onPress={()=>reviewKyc(r,'approved')}/><Btn title="Reject" danger onPress={()=>reviewKyc(r,'rejected')}/></View></RecordCard>)}</>;
    if(section==='deposits')return <><SectionHeader title="Deposit verification" subtitle="Verify bank receipt externally before crediting the customer's AED wallet."/>{list(rowsFor('deposit_requests'),r=><RecordCard key={r.id}><Text style={s.cardTitle}>{money(r.amount)} · {r.deposit_method||'bank transfer'}</Text><Status value={r.status}/><Text style={s.small}>Customer: {r.user_id}</Text><Text style={s.small}>Payment option: {r.payment_option||'—'} · Reference: {r.payment_reference||'—'}</Text><Text style={s.small}>Submitted: {fmtDate(r)}</Text><Note id={r.id}/>{r.status==='pending'||r.status==='under_review'?<><Pressable style={s.checkRow} onPress={()=>setConfirm(v=>({...v,[r.id]:!v[r.id]}))}><Text style={s.checkText}>{confirm[r.id]?'☑':'□'} I confirmed cleared funds have arrived</Text></Pressable><View style={s.actions}><Btn title="Under review" secondary onPress={()=>reviewDeposit(r,'under_review')}/><Btn title="Approve & credit" onPress={()=>reviewDeposit(r,'approved')} disabled={!confirm[r.id]}/><Btn title="Reject" danger onPress={()=>reviewDeposit(r,'rejected')}/></View></>:null}</RecordCard>)}</>;
    if(section==='rates')return <><SectionHeader title="Publish & manage payout rates" subtitle="Publish the approved customer payout rate for each destination currency. Rates expire automatically."/><RecordCard><Text style={s.cardTitle}>New payout rate</Text><Text style={s.fieldLabel}>Payout currency</Text><View style={s.currencyChoices}>{['INR','PKR','NPR','BDT','LKR','CNY','VND','THB','MYR','SGD','EUR','GBP','USD','CAD','AUD'].map(code=><Pressable key={code} onPress={()=>setManualRateForm(v=>({...v,currency:code}))} style={[s.currencyChoice,manualRateForm.currency===code&&s.currencyChoiceActive]}><Text style={[s.currencyChoiceText,manualRateForm.currency===code&&s.currencyChoiceTextActive]}>{code}</Text></Pressable>)}</View><Field label="Customer rate (1 AED =)" value={manualRateForm.rate} onChangeText={v=>setManualRateForm(x=>({...x,rate:v}))} keyboardType="decimal-pad"/><Field label="Valid until (ISO date/time)" value={manualRateForm.validUntil} onChangeText={v=>setManualRateForm(x=>({...x,validUntil:v}))} placeholder="YYYY-MM-DDTHH:mm"/><Text style={s.muted}>Use only the payout rate approved by your payout partner. Reference market rates are indicative and must be checked before publishing.</Text><Btn title="Publish rate" onPress={publishRate} disabled={Number(manualRateForm.rate)<=0||!manualRateForm.validUntil}/></RecordCard><SectionHeader title="Published and historical rates" subtitle="Current and expired rate cards."/>{list(rowsFor('remittance_rate_cards'),r=><RecordCard key={r.id}><Text style={s.cardTitle}>1 AED = {Number(r.rate_aed||0).toLocaleString('en-US',{maximumFractionDigits:8})} {r.payout_currency}</Text><Status value={r.status}/><Text style={s.small}>Published: {dateText(r.created_at)} · Valid from: {dateText(r.valid_from)} · Until: {dateText(r.valid_until)}</Text></RecordCard>)}</>;
    if(section==='remittances')return <><SectionHeader title="International transfer operations" subtitle="Process requests and record verified payout details."/>{list(rowsFor('remittance_requests'),r=><RecordCard key={r.id}><Text style={s.cardTitle}>{money(r.amount_aed)} + {money(r.fee_aed)} fee</Text><Status value={r.status}/><Text style={s.small}>Customer: {r.user_id} · {r.payout_currency||'—'}</Text><Text style={s.small}>Recipient amount: {Number(r.recipient_amount||0).toLocaleString()} {r.payout_currency}</Text><Text style={s.small}>Reward: {r.reward_mode||'—'} · {Number(r.reward_amount_local||0).toLocaleString()} {r.reward_currency||''}</Text><Text style={s.small}>Reference: {r.remittance_reference||'—'} · {fmtDate(r)}</Text>{['pending','processing'].includes(r.status)?<><Field label="Exchange rate" value={rates[r.id]?.rate??String(r.exchange_rate??'')} onChangeText={v=>updateRate(r.id,'rate',v)} keyboardType="decimal-pad"/><Field label="Recipient amount" value={rates[r.id]?.amount??String(r.recipient_amount??'')} onChangeText={v=>updateRate(r.id,'amount',v)} keyboardType="decimal-pad"/><Field label="Payout reference" value={rates[r.id]?.reference??r.remittance_reference??''} onChangeText={v=>updateRate(r.id,'reference',v)}/></>:null}<Note id={r.id}/><View style={s.actions}>{r.status==='pending'?<><Btn title="Start processing" onPress={()=>processRemit(r,'process')}/><Btn title="Reject & refund" danger onPress={()=>processRemit(r,'reject')}/></>:null}{r.status==='processing'?<><Btn title="Complete payout" onPress={()=>processRemit(r,'complete')}/><Btn title="Mark failed" danger onPress={()=>processRemit(r,'fail')}/></>:null}{r.status==='failed'?<Btn title="Refund" danger onPress={()=>processRemit(r,'refund')}/>:null}</View></RecordCard>)}</>;
    if(section==='cancellations')return <><SectionHeader title="Cancellation requests" subtitle="Confirm the payout has not been sent before approving a refund."/>{list(rowsFor('remittance_cancellation_requests').filter(r=>r.status==='pending'),r=><RecordCard key={r.id}><Text style={s.cardTitle}>Cancellation · {r.remittance_request_id}</Text><Text style={s.muted}>Customer: {r.user_id} · {fmtDate(r)}</Text><Text style={s.small}>{r.reason||'No reason supplied'}</Text><Note id={r.id}/><Pressable style={s.checkRow} onPress={()=>setConfirm(v=>({...v,[r.id]:!v[r.id]}))}><Text style={s.checkText}>{confirm[r.id]?'☑':'□'} Confirm payout has not been sent</Text></Pressable><View style={s.actions}><Btn title="Approve & refund" onPress={()=>reviewCancel(r,'approved')} disabled={!confirm[r.id]}/><Btn title="Reject" danger onPress={()=>reviewCancel(r,'rejected')}/></View></RecordCard>)}</>;
    if(section==='refunds')return <><SectionHeader title="Refund requests" subtitle="Approve or reject customer refund requests using the protected ledger function."/>{list(rowsFor('refund_requests').filter(r=>r.status==='pending'),r=><RecordCard key={r.id}><Text style={s.cardTitle}>Refund · {r.remittance_request_id}</Text><Status value={r.status}/><Text style={s.small}>Customer: {r.user_id} · {fmtDate(r)}</Text><Text style={s.muted}>{r.reason||'No reason supplied'}</Text><Note id={r.id}/><View style={s.actions}><Btn title="Approve refund" onPress={()=>reviewRefund(r,'approved')}/><Btn title="Reject" danger onPress={()=>reviewRefund(r,'rejected')}/></View></RecordCard>)}</>;
    if(section==='withdrawals')return <><SectionHeader title="Customer withdrawals" subtitle="Review AED wallet and rewards wallet payouts."/>{list(rowsFor('customer_withdrawal_requests'),r=><RecordCard key={r.id}><Text style={s.cardTitle}>{money(r.amount_aed)} · {r.wallet_type||'main'} wallet</Text><Status value={r.status}/><Text style={s.small}>Customer: {r.user_id} · {r.payout_method} · {fmtDate(r)}</Text><Field label="Payment reference" value={rates[r.id]?.reference||''} onChangeText={v=>updateRate(r.id,'reference',v)}/><Note id={r.id}/><View style={s.actions}>{r.status==='pending'?<><Btn title="Approve" onPress={()=>reviewWithdrawal(r,'approve')}/><Btn title="Reject" danger onPress={()=>reviewWithdrawal(r,'reject')}/></>:null}{r.status==='approved'?<Btn title="Mark paid" onPress={()=>reviewWithdrawal(r,'paid')}/>:null}</View></RecordCard>)}</>;
    if(section==='buy-aed')return <><SectionHeader title="Buy AED orders" subtitle="Verify INR payments before crediting AED to the customer wallet."/><RecordCard><Text style={s.cardTitle}>Buy AED settings</Text><Field label="INR per AED" value={buySettings.rate} onChangeText={v=>setBuySettings(x=>({...x,rate:v}))} keyboardType="decimal-pad"/><View style={s.switchRow}><Text style={s.checkText}>Enable Buy AED</Text><Switch value={buySettings.enabled} onValueChange={v=>setBuySettings(x=>({...x,enabled:v}))}/></View><Field label="Payment instructions" value={buySettings.instructions} onChangeText={v=>setBuySettings(x=>({...x,instructions:v}))}/><Btn title="Save settings" onPress={saveBuySettings} disabled={Number(buySettings.rate)<=0}/></RecordCard>{list(rowsFor('buy_aed_orders'),r=><RecordCard key={r.id}><Text style={s.cardTitle}>INR {Number(r.inr_amount||0).toLocaleString('en-IN')} → {money(r.aed_amount)}</Text><Status value={r.status}/><Text style={s.small}>Customer: {r.user_id} · {r.bank_name||r.payment_method||'—'}</Text><Text style={s.small}>Rate: {r.inr_per_aed} · Reference: {r.payment_reference||'—'}</Text><Text style={s.small}>Date: {r.transfer_date||fmtDate(r)}</Text><Note id={r.id}/><View style={s.actions}>{['pending','under_review'].includes(r.status)?<><Btn title="Review" secondary onPress={()=>reviewBuyAed(r,'review')}/><Btn title="Approve & credit" onPress={()=>reviewBuyAed(r,'approve')}/><Btn title="Reject" danger onPress={()=>reviewBuyAed(r,'reject')}/></>:null}</View></RecordCard>)}</>;
    if(section==='support')return <><SectionHeader title="Customer support" subtitle="Respond to customer tickets and update their status."/>{list(rowsFor('support_tickets'),r=><RecordCard key={r.id}><Text style={s.cardTitle}>{r.subject||'Support ticket'}</Text><Status value={r.status}/><Text style={s.small}>Customer: {r.user_id} · {r.category} · {fmtDate(r)}</Text><Text style={s.muted}>{r.description}</Text><Note id={r.id}/><View style={s.actions}><Btn title="In review" secondary onPress={()=>updateTicket(r,'in_review')}/><Btn title="Resolve" onPress={()=>updateTicket(r,'resolved')}/><Btn title="Close" danger onPress={()=>updateTicket(r,'closed')}/></View></RecordCard>)}</>;
    if(section==='customers')return <><SectionHeader title="Customer directory" subtitle="View customer records and maintain permanent IDs and usernames."/>{list(rowsFor('profiles'),r=><RecordCard key={r.user_id}><Text style={s.cardTitle}>{r.full_name||'Customer'}</Text><Text style={s.small}>Phone: {r.phone||'—'} · Account: {r.user_id}</Text><Field label="Username" value={customerEdits[r.user_id]?.username??r.username??''} onChangeText={v=>setCustomerEdits(x=>({...x,[r.user_id]:{...x[r.user_id],username:v}}))}/><Field label="Permanent customer ID" value={customerEdits[r.user_id]?.customer_id??r.customer_id??''} onChangeText={v=>setCustomerEdits(x=>({...x,[r.user_id]:{...x[r.user_id],customer_id:v}}))}/><View style={s.actions}><Btn title="Save username" onPress={()=>saveCustomer(r,'username')}/><Btn title="Save customer ID" secondary onPress={()=>saveCustomer(r,'customer_id')}/></View></RecordCard>)}</>;
    if(section==='treasury')return <><SectionHeader title="Company treasury" subtitle="Internal ledger balances are accounting figures, not verified bank cash."/><View style={s.grid}>{cards('Available company pool',money(treasury.admin_pool_balance))}{cards('Remittance holding',money(treasury.holding_balance))}</View><RecordCard><Text style={s.warning}>Reconciliation warning</Text><Text style={s.muted}>Reconcile this ledger against company bank statements and payout-partner settlements. Do not treat these figures as verified bank cash.</Text></RecordCard><RecordCard><Text style={s.cardTitle}>Record company pool withdrawal</Text><Field label="Amount AED" value={poolForm.amount} onChangeText={v=>setPoolForm(x=>({...x,amount:v}))} keyboardType="decimal-pad"/><Field label="Destination bank" value={poolForm.bank} onChangeText={v=>setPoolForm(x=>({...x,bank:v}))}/><Field label="Account name" value={poolForm.accountName} onChangeText={v=>setPoolForm(x=>({...x,accountName:v}))}/><Field label="UAE IBAN" value={poolForm.iban} onChangeText={v=>setPoolForm(x=>({...x,iban:v.toUpperCase()}))}/><Field label="Purpose" value={poolForm.purpose} onChangeText={v=>setPoolForm(x=>({...x,purpose:v}))}/><Field label="Notes" value={poolForm.notes} onChangeText={v=>setPoolForm(x=>({...x,notes:v}))}/><Btn title="Create withdrawal record" onPress={createPoolWithdrawal} disabled={Number(poolForm.amount)<=0}/></RecordCard><SectionHeader title="Company pool withdrawals" subtitle="Mark paid only after the bank transfer is complete."/>{list(poolWithdrawals,r=><RecordCard key={r.id}><Text style={s.cardTitle}>{money(r.amount_aed)} · {r.destination_bank}</Text><Status value={r.status}/><Text style={s.small}>{r.destination_account_name} · {r.destination_iban}</Text><Field label="Bank payment reference" value={poolRefs[r.id]||''} onChangeText={v=>setPoolRefs(x=>({...x,[r.id]:v}))}/>{r.status==='pending'?<Btn title="Mark paid after bank transfer" onPress={()=>markPoolPaid(r)}/>:null}</RecordCard>)}</>;
    if(section==='rewards')return <><SectionHeader title="Rewards promotion" subtitle="Manage the existing India/Pakistan promotional offer settings."/><RecordCard><Text style={s.cardTitle}>+1 INR / PKR per eligible AED transferred</Text><View style={s.switchRow}><Text style={s.checkText}>Promotion enabled</Text><Switch value={promotion.enabled} onValueChange={v=>setPromotion(x=>({...x,enabled:v}))}/></View><Field label="Expiry date (YYYY-MM-DD, optional)" value={promotion.expires_on} onChangeText={v=>setPromotion(x=>({...x,expires_on:v}))} placeholder="Leave blank for no expiry"/><Btn title="Save promotion settings" onPress={savePromotion}/><Text style={s.muted}>The promotion settings are updated without changing historical transactions.</Text></RecordCard></>;
    return null;
  };

  const active=useMemo(()=>currentTitle, [currentTitle]);
  return <View style={s.page}>
    <View style={s.topbar}>
      <Pressable style={s.menuButton} onPress={()=>setMenuOpen(v=>!v)}><Text style={s.menuGlyph}>{menuOpen?'×':'☰'}</Text></Pressable>
      <View style={{flex:1}}><Text style={s.brand}>FLASH REMIT · OPERATIONS</Text><Text style={s.topTitle}>{active}</Text></View>
      <Pressable style={s.refreshButton} onPress={()=>void load()}><Text style={s.refreshText}>↻</Text></Pressable>
    </View>
    {menuOpen?<View style={s.menuPanel}><ScrollView showsVerticalScrollIndicator={true} nestedScrollEnabled contentContainerStyle={s.menuItems}>{MENU.map(item=><Pressable key={item.key} onPress={()=>{setSection(item.key);setMenuOpen(false);setMessage('');setError('');}} style={[s.menuItem,section===item.key&&s.menuItemActive]}><Text style={[s.menuItemText,section===item.key&&s.menuItemTextActive]}>{'›  '+item.label}</Text></Pressable>)}</ScrollView></View>:null}
    <View style={s.identity}><Text style={s.identityText}>{email} · {role.replaceAll('_',' ')}</Text><Pressable onPress={onSignOut}><Text style={s.signOut}>Sign out</Text></Pressable></View>
    {message?<Text style={s.success}>{message}</Text>:null}{error?<Text style={s.error}>{error}</Text>:null}
    <ScrollView style={s.body} contentContainerStyle={s.bodyContent} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>{setRefreshing(true);void load(true);}}/>}>
      {loading?<ActivityIndicator size="large" color="#12B8A6"/>:renderSection()}
    </ScrollView>
  </View>;
}

const s=StyleSheet.create({
  page:{flex:1,backgroundColor:'#F5F8FC'},topbar:{backgroundColor:'#061A35',paddingHorizontal:16,paddingVertical:14,flexDirection:'row',alignItems:'center',gap:10},
  menuButton:{width:42,height:42,borderRadius:12,backgroundColor:'#102D4E',alignItems:'center',justifyContent:'center'},menuGlyph:{color:'#FFF',fontSize:23,fontWeight:'800'},
  brand:{color:'#7DDDD2',fontSize:9,fontWeight:'900',letterSpacing:1.5},topTitle:{color:'#FFF',fontSize:20,fontWeight:'900',marginTop:3},refreshButton:{width:38,height:38,alignItems:'center',justifyContent:'center'},refreshText:{color:'#FFF',fontSize:26},
  menuPanel:{backgroundColor:'#FFF',borderBottomWidth:1,borderColor:'#DDE5F0',maxHeight:440,paddingHorizontal:12,paddingVertical:10},menuItems:{paddingBottom:4,gap:6,flexDirection:'column'},menuItem:{width:'100%',paddingHorizontal:16,paddingVertical:14,borderRadius:13,backgroundColor:'#F3F6FA'},menuItemActive:{backgroundColor:'#12B8A6'},menuItemText:{fontSize:13,fontWeight:'800',color:'#334155'},menuItemTextActive:{color:'#FFF'},currencyChoices:{flexDirection:'row',flexWrap:'wrap',gap:7},currencyChoice:{paddingHorizontal:12,paddingVertical:8,borderRadius:9,backgroundColor:'#F1F5F9'},currencyChoiceActive:{backgroundColor:'#12B8A6'},currencyChoiceText:{fontSize:12,fontWeight:'800',color:'#334155'},currencyChoiceTextActive:{color:'#FFF'},
  identity:{backgroundColor:'#FFF',paddingHorizontal:15,paddingVertical:10,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderColor:'#E4EAF3'},identityText:{fontSize:11,color:'#64748B',flex:1},signOut:{fontSize:12,color:'#B42318',fontWeight:'800',paddingLeft:10},
  body:{flex:1},bodyContent:{padding:14,gap:12,paddingBottom:35},sectionHeader:{gap:4,marginBottom:3},sectionTitle:{fontSize:22,fontWeight:'900',color:'#071A35',letterSpacing:-0.4},muted:{fontSize:13,color:'#64748B',lineHeight:19},small:{fontSize:11,color:'#64748B',lineHeight:17},
  grid:{flexDirection:'row',flexWrap:'wrap',gap:9},metric:{backgroundColor:'#FFF',borderRadius:14,padding:13,minWidth:'47%',flexGrow:1,borderWidth:1,borderColor:'#E4EAF3'},metricValue:{fontSize:22,fontWeight:'900',color:'#12B8A6'},metricLabel:{fontSize:11,color:'#334155',fontWeight:'700',marginTop:4},
  card:{backgroundColor:'#FFF',borderRadius:19,padding:16,gap:9,borderWidth:1,borderColor:'#E7EDF5',elevation:2},cardTitle:{fontSize:15,fontWeight:'900',color:'#071A35'},status:{alignSelf:'flex-start',fontSize:9,fontWeight:'900',color:'#087F74',backgroundColor:'#DFF4EF',paddingHorizontal:9,paddingVertical:5,borderRadius:18,overflow:'hidden'},field:{gap:5,marginTop:3},fieldLabel:{fontSize:11,fontWeight:'800',color:'#334155'},input:{borderWidth:1,borderColor:'#D9E2F0',borderRadius:12,backgroundColor:'#FBFCFE',paddingHorizontal:13,paddingVertical:11,color:'#0F172A',fontSize:13},
  button:{backgroundColor:'#12B8A6',paddingHorizontal:14,paddingVertical:12,borderRadius:12,alignItems:'center',justifyContent:'center',minHeight:46},buttonText:{color:'#FFF',fontSize:12,fontWeight:'800'},buttonSecondary:{backgroundColor:'#DFF4EF'},buttonSecondaryText:{color:'#087F74'},buttonDanger:{backgroundColor:'#FEE2E2'},buttonDangerText:{color:'#991B1B'},disabled:{opacity:.45},actions:{flexDirection:'row',flexWrap:'wrap',gap:7},checkRow:{padding:10,backgroundColor:'#F1F5F9',borderRadius:10},checkText:{fontSize:12,fontWeight:'700',color:'#334155'},switchRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12},empty:{padding:15,textAlign:'center',color:'#64748B',fontSize:13},warning:{color:'#B45309',fontWeight:'900'},success:{backgroundColor:'#DCFCE7',color:'#166534',padding:9,fontSize:12},error:{backgroundColor:'#FEE2E2',color:'#991B1B',padding:9,fontSize:12}
});
