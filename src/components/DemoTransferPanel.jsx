import React,{useCallback,useEffect,useState} from 'react';
import {supabase} from '../lib/supabase';
import {downloadTransferInvoice} from '../lib/transferInvoice';
import {RefreshCw,Send,ShieldCheck,Clock3,CheckCircle2,AlertTriangle} from 'lucide-react';

const money=n=>'AED '+Number(n||0).toLocaleString('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2});
const dateText=d=>d?new Date(d).toLocaleString('en-AE',{timeZone:'Asia/Dubai',dateStyle:'medium',timeStyle:'short'})+' GST':'—';
const steps=[['submitted','Submitted'],['amount_verified','Details verified'],['processing_simulated','Demo processing'],['completed_demo','Demo completed']];
const label=s=>({submitted:'Submitted',amount_verified:'Details verified',processing_simulated:'Demo processing',completed_demo:'Demo completed',rejected_demo:'Rejected (demo)'})[s]||s;

export default function DemoTransferPanel({user,mode='customer',role='customer'}){
 const admin=mode==='admin';
 const [rows,setRows]=useState([]);
 const [beneficiaries,setBeneficiaries]=useState([]);
 const [beneficiaryId,setBeneficiaryId]=useState('');
 const [amount,setAmount]=useState('100');
 const [notes,setNotes]=useState({});
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 const [expanded,setExpanded]=useState(null);
 const [receiptForms,setReceiptForms]=useState({});
 const [receiptFiles,setReceiptFiles]=useState({});

 const load=useCallback(async()=>{
  setLoading(true);setError('');
  if(admin){
   const {data,error}=await supabase.rpc('admin_list_demo_transfers');
   if(error)setError(error.message);else setRows(data||[]);
  }else{
   const [r,b]=await Promise.all([
    supabase.from('demo_transfer_requests').select('*').eq('user_id',user.id).order('created_at',{ascending:false}).limit(50),
    supabase.from('beneficiaries').select('id,recipient_name,country_name,country_code,payout_currency,payout_method,bank_name').eq('user_id',user.id).order('created_at',{ascending:false})
   ]);
   if(r.error)setError(r.error.message);else setRows(r.data||[]);
   if(b.error)setError(v=>v||b.error.message);else setBeneficiaries(b.data||[]);
  }
  setLoading(false);
 },[admin,user?.id]);
 useEffect(()=>{load()},[load]);

 const act=async fn=>{
  setBusy(true);setError('');setMessage('');
  try{await fn();setMessage('Demo action saved. No real money was moved.');await load()}
  catch(e){setError(e?.message||'Unable to complete demo action.')}
  finally{setBusy(false)}
 };
 const submit=e=>{
  e.preventDefault();
  return act(async()=>{
   if(!beneficiaryId)throw new Error('Choose a saved beneficiary.');
   const value=Number(amount);
   if(!Number.isFinite(value)||value<100||value>5000)throw new Error('Demo amount must be between AED 100 and AED 5,000.');
   const {error}=await supabase.rpc('submit_demo_transfer',{p_beneficiary_id:beneficiaryId,p_amount_aed:value});
   if(error)throw error;
   setAmount('100');
  });
 };

 const recordPayoutEvidence=row=>act(async()=>{
  const form=receiptForms[row.id]||{},file=receiptFiles[row.id];
  const missing=[];
  if(!file)missing.push('receipt file');
  if(!form.method)missing.push('payment method');
  if(!form.reference?.trim())missing.push('UTR / transaction reference');
  if(!form.paidAt)missing.push('payment date and time');
  if(missing.length)throw new Error('Missing required field(s): '+missing.join(', ')+'. Please check the fields in this transfer card and select the receipt file again if needed.');
  const paidAt=new Date(form.paidAt);
  if(Number.isNaN(paidAt.getTime()))throw new Error('Payment date/time is invalid. Please select it again.');
  if(!['application/pdf','image/jpeg','image/png'].includes(file.type))throw new Error('Unsupported receipt format. Please choose a PDF, JPG or PNG file.');
  const safe=String(file.name||'receipt').replace(/[^a-zA-Z0-9._-]+/g,'_').slice(-80);
  const path='payout/demo/'+row.id+'/'+crypto.randomUUID()+'-'+safe;
  const {error:uploadError}=await supabase.storage.from('partner-finance-evidence').upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream'});
  if(uploadError)throw uploadError;
  const {error}=await supabase.rpc('admin_record_demo_payout_evidence',{p_request_id:row.id,p_payment_method:form.method,p_transaction_reference:form.reference.trim(),p_paid_at:paidAt.toISOString(),p_evidence_storage_path:path});
  if(error)throw error;
 });
 const verifyPayoutEvidence=(row,decision)=>act(async()=>{
  const {error}=await supabase.rpc('admin_verify_demo_payout_evidence',{p_request_id:row.id,p_decision:decision,p_notes:notes[row.id]||null});
  if(error)throw error;
 });

 const update=(row,action)=>act(async()=>{
  const {error}=await supabase.rpc('admin_update_demo_transfer',{p_request_id:row.id,p_action:action,p_notes:notes[row.id]||null});
  if(error)throw error;
 });

 const statusPill=s=><span className="fr-status fr-status-pending">{label(s)}</span>;
 const progress=r=><div className="fr-demo-steps">{steps.map(([key,title],i)=>{
  const active=steps.findIndex(x=>x[0]===r.status);
  const done=r.status==='completed_demo'||i<=active;
  return <span key={key} className={done?'is-done':''}><i>{done?'✓':i+1}</i>{title}</span>;
 })}</div>;

 return <section className="fr-demo-panel">
  <div className="fr-page-intro"><h2>{admin?'Customer demo submissions':'Try a Flash Remit transfer'}</h2><p>{admin?'Review demo requests using the separate Finance and Super Admin workflow.':'Submit a simulated transfer using your saved beneficiary and view every status update.'}</p></div>
  {error&&<div className="fr-alert" role="alert" style={{background:'#fff0f0',borderColor:'#e8a2a2',color:'#8a2020',marginBottom:12}}><AlertTriangle size={18}/><b>Action failed</b><span>{error}</span></div>}
  {message&&<div className="fr-alert" role="status" style={{background:'#effaf2',borderColor:'#9bd3a8',color:'#185b2b',marginBottom:12}}><CheckCircle2 size={18}/><span>{message}</span></div>}
  <div className="fr-alert" style={{background:'#fff7df',borderColor:'#f0d58a',color:'#755300'}}><AlertTriangle size={18}/> <b>DEMO / TEST ONLY — NO REAL MONEY</b><span> This workflow does not debit wallets, send funds, create payout instructions or settle partner balances.</span></div>
  {!admin&&<div className="fr-panel fr-form-panel">
   <form className="fr-form-grid" onSubmit={submit}>
    <label className="fr-field fr-span-2">Saved beneficiary
     <select required value={beneficiaryId} onChange={e=>setBeneficiaryId(e.target.value)}>
      <option value="">Choose a beneficiary</option>
      {beneficiaries.map(b=><option key={b.id} value={b.id}>{b.recipient_name} · {b.country_name||b.country_code} · {b.payout_currency}</option>)}
     </select>
    </label>
    <label className="fr-field">Demo amount (AED)
     <input type="number" min="100" max="5000" step="0.01" required value={amount} onChange={e=>setAmount(e.target.value)}/>
    </label>
    <div className="fr-form-note">The demo quote uses the currently published destination rate and the configured fee rule. Amounts are for testing only.</div>
    <button className="fr-primary" disabled={busy||beneficiaries.length===0}><Send size={16}/> {busy?'Submitting…':'Submit demo transfer'}</button>
   </form>
   {beneficiaries.length===0&&<p className="fr-muted">Add a beneficiary in the Beneficiaries tab first. Use test details only; do not enter real bank account credentials for this demo.</p>}
  </div>}
  <div className="fr-panel">
   <div className="fr-section-head"><div><h3>{admin?'Demo queue':'Your demo transfers'}</h3><p>All entries are isolated from real remittance and wallet ledgers.</p></div><button className="fr-secondary" onClick={load} disabled={loading}><RefreshCw size={15}/> Refresh</button></div>
   {loading?<div className="fr-loading">Loading demo records…</div>:rows.length===0?<div className="fr-empty">No demo transfers yet.</div>:rows.map(r=><article className="fr-admin-record" key={r.id}>
    <div className="fr-admin-record-head"><div><b>{money(r.amount_aed)} + {money(r.fee_aed)} fee</b><small>{admin?'Customer '+r.user_id+' · ':''}{r.recipient_name} · {r.country_code} · {dateText(r.created_at)}</small></div>{statusPill(r.status)}</div>
    <div className="fr-admin-grid"><span>Recipient: <b>{Number(r.recipient_amount).toLocaleString()} {r.payout_currency}</b></span><span>Demo rate: 1 AED = {Number(r.exchange_rate).toLocaleString()} {r.payout_currency} · {r.rate_label||'Not live FX'}</span><span>Total (illustrative): {money(r.total_payable_aed)}</span><span>Method: {String(r.payout_method||'—').replaceAll('_',' ')}</span></div>
    {progress(r)}
    {!admin&&<><button type="button" className="fr-transfer-details-btn" aria-expanded={expanded===r.id} onClick={()=>setExpanded(v=>v===r.id?null:r.id)}>{expanded===r.id?'Hide details':'View details'} <span>{expanded===r.id?'−':'+'}</span></button>
    {expanded===r.id&&<div className="fr-invoice-details">
      <div className="fr-invoice-details-head"><div><b>Full demo transfer details</b><small>TEST MODE · No real money moved</small></div><button type="button" className="fr-primary fr-invoice-download" onClick={()=>downloadTransferInvoice(r)}>Download PDF invoice</button></div>
      {r.status==='completed_demo'&&r.payout_evidence_verified_at&&<div className="fr-demo-payout-receipt"><b>Beneficiary payout confirmation</b><small>Verified demo payment · {String(r.payout_payment_method||'').toUpperCase()} · UTR {r.payout_transaction_reference}</small><button type="button" className="fr-primary fr-invoice-download" onClick={()=>downloadTransferInvoice({...r,receipt_type:'payout'})}>Download payout receipt PDF</button></div>}
      <div className="fr-invoice-grid">
        <div><span>Transaction reference</span><b>{'DEMO-'+String(r.id).slice(0,12).toUpperCase()}</b></div>
        <div><span>Transfer date &amp; time (UAE)</span><b>{dateText(r.created_at)}</b></div>
        <div><span>Sender home country / nationality</span><b>{r.sender_nationality_snapshot||'Not recorded'}</b></div>
        <div><span>Destination country</span><b>{r.country_name||r.country_code}</b></div>
        <div><span>Beneficiary</span><b>{r.recipient_name}</b></div>
        <div><span>Payout method</span><b>{String(r.payout_method||'—').replaceAll('_',' ')}</b></div>
        <div><span>Bank</span><b>{r.bank_name||'Not applicable'}</b></div>
        <div><span>Account number</span><b>{r.bank_account_reference_snapshot||'Not recorded'}</b></div>
        <div><span>IBAN</span><b>{r.iban_snapshot||'Not recorded'}</b></div>
        <div><span>SWIFT / BIC</span><b>{r.swift_bic_snapshot||'Not recorded'}</b></div>
        <div><span>IFSC / routing code</span><b>{r.routing_code_snapshot||'Not recorded'}</b></div>
        <div><span>Branch / city</span><b>{[r.branch_name_snapshot,r.city_snapshot].filter(Boolean).join(' · ')||'Not recorded'}</b></div>
        <div><span>Account type</span><b>{r.account_type_snapshot||'Not recorded'}</b></div>
        <div><span>Mobile wallet number</span><b>{r.mobile_number_snapshot||'Not recorded'}</b></div>
      </div>
      <div className="fr-invoice-amounts">
        <div><span>Transfer amount</span><b>{money(r.amount_aed)}</b></div>
        <div><span>Service fee (incl. VAT)</span><b>{money(r.fee_aed)}</b></div>
        {Number(r.fee_aed||0)>0&&<div><span>VAT included (5%)</span><b>{money(Number(r.fee_aed)*5/105)}</b></div>}
        <div><span>Total (illustrative)</span><b>{money(r.total_payable_aed)}</b></div>
        <div><span>Exchange rate</span><b>1 AED = {Number(r.exchange_rate||0).toLocaleString()} {r.payout_currency}</b></div>
        <div><span>Destination amount</span><b>{Number(r.recipient_amount||0).toLocaleString()} {r.payout_currency}</b></div>
      </div>
    </div>}</>}
    {r.admin_notes&&<p className="fr-muted">Admin note: {r.admin_notes}</p>}
    {admin&&<><label className="fr-admin-note">Review note<input value={notes[r.id]||''} onChange={e=>setNotes(v=>({...v,[r.id]:e.target.value}))} placeholder="Optional demo review note"/></label><div className="fr-admin-actions">
     {r.status==='submitted'&&<button className="fr-admin-btn success" disabled={busy} onClick={()=>update(r,'verify_details')}>Finance: verify details</button>}
     {role==='super_admin'&&r.status==='amount_verified'&&<button className="fr-admin-btn success" disabled={busy} onClick={()=>update(r,'start_simulation')}>Start simulated processing</button>}
     {role==='super_admin'&&r.status==='processing_simulated'&&<div className="fr-demo-payout-evidence">
      <b>Upload Indian payout receipt (private)</b>
      <label className="fr-admin-note">Payment method<select value={receiptForms[r.id]?.method||'upi'} onChange={e=>setReceiptForms(v=>({...v,[r.id]:{...v[r.id],method:e.target.value}}))}><option value="upi">UPI</option><option value="imps">IMPS</option><option value="neft">NEFT</option><option value="rtgs">RTGS</option><option value="bank_transfer">Bank transfer</option><option value="other">Other</option></select></label>
      <label className="fr-admin-note">UTR / transaction reference<input value={receiptForms[r.id]?.reference||''} onChange={e=>setReceiptForms(v=>({...v,[r.id]:{...v[r.id],reference:e.target.value}}))} placeholder="Exact UTR from receipt"/></label>
      <label className="fr-admin-note">Payment date and time<input type="datetime-local" value={receiptForms[r.id]?.paidAt||''} onChange={e=>setReceiptForms(v=>({...v,[r.id]:{...v[r.id],paidAt:e.target.value}}))}/></label>
      <label className="fr-admin-note">Indian payment receipt<input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e=>setReceiptFiles(v=>({...v,[r.id]:e.target.files?.[0]||null}))}/>{receiptFiles[r.id]?.name&&<small>{receiptFiles[r.id].name}</small>}</label>
      <button className="fr-admin-btn" disabled={busy||!receiptFiles[r.id]||!receiptForms[r.id]?.reference||!receiptForms[r.id]?.paidAt} onClick={()=>recordPayoutEvidence(r)}>Upload receipt and save payout details</button>
     </div>}
     {role==='finance'&&r.status==='processing_simulated'&&r.payout_evidence_storage_path&&<div className="fr-admin-actions"><span className="fr-form-note">Receipt uploaded · {String(r.payout_payment_method||'').toUpperCase()} · UTR {r.payout_transaction_reference} · {dateText(r.payout_paid_at)}</span>{!r.payout_evidence_verified_at&&<button className="fr-admin-btn success" disabled={busy} onClick={()=>verifyPayoutEvidence(r,'approve')}>Finance: verify payout receipt</button>}{r.payout_evidence_verified_at&&<span className="fr-status fr-status-completed">Payout evidence verified</span>}</div>}
     {role==='super_admin'&&r.status==='processing_simulated'&&<button className="fr-admin-btn success" disabled={busy||!r.payout_evidence_verified_at} onClick={()=>update(r,'complete_demo')}>Complete demo transfer</button>}
     {role==='super_admin'&&['submitted','amount_verified'].includes(r.status)&&<button className="fr-admin-btn danger" disabled={busy} onClick={()=>update(r,'reject_demo')}>Reject demo</button>}
    </div></>}
    {r.status==='completed_demo'&&<p className="fr-form-note"><CheckCircle2 size={15}/> Demo completed only. Beneficiary has not received money.</p>}
    {r.status==='rejected_demo'&&<p className="fr-form-note">This demo request was rejected. No refund or wallet adjustment was needed.</p>}
   </article>)}
  </div>
 </section>;
}
