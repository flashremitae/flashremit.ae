import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {supabase} from '../lib/supabase';
import {RefreshCw,Upload,ShieldCheck,FileCheck2,Banknote,ArrowRightLeft,AlertTriangle} from 'lucide-react';

const BUCKET='partner-finance-evidence';
const fmt=n=>'AED '+Number(n||0).toLocaleString('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2});
const dt=d=>d?new Date(d).toLocaleString('en-AE',{dateStyle:'medium',timeStyle:'short'}):'—';
const status=s=><span className={'fr-status fr-status-'+String(s||'pending').toLowerCase().replaceAll('_','-')}>{String(s||'pending').replaceAll('_',' ')}</span>;
const cleanName=name=>String(name||'evidence').replace(/[^a-zA-Z0-9._-]+/g,'_').slice(-90);

export default function PartnerFinancePanel({requests=[],role='finance'}){
 const [payouts,setPayouts]=useState([]);
 const [instructions,setInstructions]=useState([]);
 const [environment,setEnvironment]=useState({current_environment:'test',live_operations_enabled:false});
 const [instructionForm,setInstructionForm]=useState({requestId:'',partner:'Remitly Business'});
 const [batches,setBatches]=useState([]);
 const [allocations,setAllocations]=useState([]);
 const [auditEvents,setAuditEvents]=useState([]);
 const [selectedBatch,setSelectedBatch]=useState('');
 const [selectedPayout,setSelectedPayout]=useState('');
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 const [payoutForm,setPayoutForm]=useState({requestId:'',partner:'',reference:'',currency:'',amount:''});
 const [payoutFile,setPayoutFile]=useState(null);
 const [batchForm,setBatchForm]=useState({partner:'',reference:'',start:'',end:'',total:''});
 const [statementFile,setStatementFile]=useState(null);
 const [allocationAmount,setAllocationAmount]=useState('');
 const [bankForm,setBankForm]=useState({amount:'',reference:''});
 const [bankFile,setBankFile]=useState(null);

 const load=useCallback(async()=>{
  setLoading(true);setError('');
  const [p,b,a,i,e]=await Promise.all([
   supabase.rpc('admin_list_partner_payout_attempts',{p_status:null}),
   supabase.rpc('admin_list_partner_settlement_batches',{p_status:null}),
   supabase.rpc('admin_list_partner_finance_audit_events',{p_limit:100}),
   supabase.rpc('admin_list_remittance_payout_instructions',{p_status:null}),
   supabase.rpc('admin_get_finance_environment_status')
  ]);
  if(p.error)setError(p.error.message);else setPayouts(p.data||[]);
  if(b.error)setError(v=>v||b.error.message);else{
   setBatches(b.data||[]);
   if(!selectedBatch&&b.data?.length)setSelectedBatch(b.data[0].id);
  }
  if(a.error)setError(v=>v||a.error.message);else setAuditEvents(a.data||[]);
  if(i.error)setError(v=>v||i.error.message);else setInstructions(i.data||[]);
  if(e.error)setError(v=>v||e.error.message);else if(e.data?.[0])setEnvironment(e.data[0]);
  setLoading(false);
 },[selectedBatch]);
 useEffect(()=>{load()},[load]);

 useEffect(()=>{
  if(!selectedBatch){setAllocations([]);return}
  let alive=true;
  supabase.rpc('admin_list_partner_settlement_allocations',{p_settlement_batch_id:selectedBatch})
   .then(({data,error})=>{if(!alive)return;if(error)setError(error.message);else setAllocations(data||[])});
  return ()=>{alive=false};
 },[selectedBatch,batches]);

 const processingRequests=useMemo(()=>requests.filter(r=>r.status==='processing'),[requests]);
 const verifiedPayouts=useMemo(()=>payouts.filter(p=>p.status==='verified_paid'),[payouts]);
 const approvedInstructions=useMemo(()=>instructions.filter(i=>i.status==='approved'),[instructions]);
 useEffect(()=>{if(role==='super_admin'&&processingRequests.length===1&&!instructionForm.requestId){setInstructionForm(v=>({...v,requestId:processingRequests[0].id,partner:v.partner||'Remitly Business'}));}},[role,processingRequests,instructionForm.requestId]);
 const selectedBatchRow=batches.find(b=>b.id===selectedBatch);

 const uploadEvidence=async(file,path)=>{
  if(!file)throw new Error('Select the required evidence file first.');
  const {error}=await supabase.storage.from(BUCKET).upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream'});
  if(error)throw error;
  return path;
 };
 const perform=async(fn)=>{
  setBusy(true);setError('');setMessage('');
  try{await fn();setMessage('Saved successfully.');await load()}
  catch(e){setError(e?.message||'Finance action failed.')}
  finally{setBusy(false)}
 };
 const prepareInstruction=()=>perform(async()=>{
  if(!instructionForm.requestId||!instructionForm.partner.trim())throw new Error('Choose a processing remittance and enter the payout partner.');
  const {error}=await supabase.rpc('prepare_remittance_payout_instruction',{p_remittance_request_id:instructionForm.requestId,p_partner_name:instructionForm.partner.trim()});
  if(error)throw error;
  setInstructionForm({requestId:'',partner:'Remitly Business'});
 });
 const verifyInstruction=(id,decision)=>perform(async()=>{
  const {error}=await supabase.rpc('verify_remittance_payout_instruction',{p_instruction_id:id,p_decision:decision,p_notes:null});
  if(error)throw error;
 });
 const recordPayout=()=>perform(async()=>{
  if(!payoutForm.requestId||!payoutForm.partner.trim()||!payoutForm.reference.trim())throw new Error('Choose a Finance-approved instruction and enter the partner transaction reference.');
  const fileName=cleanName(payoutFile?.name);
  const path='payout/'+payoutForm.requestId+'/'+crypto.randomUUID()+'-'+fileName;
  await uploadEvidence(payoutFile,path);
  const {error}=await supabase.rpc('record_partner_payout_attempt',{
   p_remittance_request_id:payoutForm.requestId,
   p_partner_name:payoutForm.partner.trim(),
   p_partner_transaction_reference:payoutForm.reference.trim(),
   p_payout_currency:payoutForm.currency.trim().toUpperCase(),
   p_payout_amount:Number(payoutForm.amount),
   p_evidence_storage_path:path
  });
  if(error)throw error;
  setPayoutFile(null);setPayoutForm({requestId:'',partner:'',reference:'',currency:'',amount:''});
 });
 const verifyPayout=id=>perform(async()=>{
  const {error}=await supabase.rpc('verify_partner_payout_attempt',{p_payout_attempt_id:id,p_verification_notes:null});
  if(error)throw error;
 });
 const createBatch=()=>perform(async()=>{
  if(!batchForm.partner.trim()||!batchForm.reference.trim()||!batchForm.start||!batchForm.end||Number(batchForm.total)<=0)throw new Error('Complete partner, statement reference, period and positive statement total.');
  const path='settlement/'+crypto.randomUUID()+'-'+cleanName(statementFile?.name);
  await uploadEvidence(statementFile,path);
  const {error}=await supabase.rpc('create_partner_settlement_batch',{
   p_partner_name:batchForm.partner.trim(),
   p_partner_statement_reference:batchForm.reference.trim(),
   p_statement_period_start:batchForm.start,
   p_statement_period_end:batchForm.end,
   p_statement_total_aed:Number(batchForm.total),
   p_bank_received_aed:0,
   p_bank_transaction_reference:null,
   p_statement_evidence_path:path,
   p_bank_evidence_path:null
  });
  if(error)throw error;
  setStatementFile(null);setBatchForm({partner:'',reference:'',start:'',end:'',total:''});
 });
 const allocate=()=>perform(async()=>{
  if(!selectedBatch||!selectedPayout||Number(allocationAmount)<=0)throw new Error('Choose a settlement batch, verified payout and positive AED allocation.');
  const {error}=await supabase.rpc('allocate_partner_settlement',{
   p_settlement_batch_id:selectedBatch,
   p_payout_attempt_id:selectedPayout,
   p_allocated_amount_aed:Number(allocationAmount)
  });
  if(error)throw error;
  setAllocationAmount('');
 });
 const recordBankReceipt=()=>perform(async()=>{
  if(!selectedBatch||Number(bankForm.amount)<0||!bankForm.reference.trim())throw new Error('Enter the cumulative AED received and bank transaction reference.');
  const path='settlement/'+crypto.randomUUID()+'-'+cleanName(bankFile?.name);
  await uploadEvidence(bankFile,path);
  const {error}=await supabase.rpc('record_partner_bank_receipt',{
   p_settlement_batch_id:selectedBatch,
   p_bank_received_aed:Number(bankForm.amount),
   p_bank_transaction_reference:bankForm.reference.trim(),
   p_bank_evidence_path:path
  });
  if(error)throw error;
  setBankFile(null);setBankForm({amount:'',reference:''});
 });
 const verifyBatch=()=>perform(async()=>{
  if(!selectedBatch)throw new Error('Select a settlement batch.');
  const {error}=await supabase.rpc('verify_partner_settlement_batch',{p_settlement_batch_id:selectedBatch,p_verification_notes:null});
  if(error)throw error;
 });

 const field=(label,value,onChange,props={})=><label className="fr-admin-note">{label}<input value={value} onChange={e=>onChange(e.target.value)} {...props}/></label>;
 const fileField=(label,file,onChange)=><label className="fr-admin-note">{label}<input type="file" accept=".pdf,.jpg,.jpeg,.png,.csv,.xlsx" onChange={e=>onChange(e.target.files?.[0]||null)}/>{file&&<small>{file.name}</small>}</label>;
 const action=(label,fn,kind='secondary')=><button className={'fr-admin-btn '+kind} disabled={busy} onClick={fn}>{label}</button>;

 return <section>
  <div className="fr-page-intro"><h2>Partner payout & settlement</h2><p>Record beneficiary payouts, verify evidence independently, allocate partner statements and reconcile actual bank receipts. Beneficiary payout and partner cash settlement are separate events.</p></div>
  <div className="fr-alert fr-alert-error"><b>{String(environment.current_environment||'test').toUpperCase()} MODE</b> · {environment.live_operations_enabled?'Live operations enabled':'Live operations disabled'} · Customer booking remains locked until production approval.</div>
  <div className="fr-callout"><ShieldCheck/><div><b>Financial control boundary</b><p>A payout marked verified does not mean Flash Remit has received partner cash. Only a separately verified statement-to-bank reconciliation can mark a batch settled. Upload evidence to the private finance bucket.</p></div></div>
  {message&&<div className="fr-alert fr-alert-ok">{message}</div>}{error&&<div className="fr-alert fr-alert-error">{error}</div>}
  {role==='super_admin'&&<div className="fr-panel fr-form-panel">
   <h3 className="fr-panel-title"><FileCheck2 size={18}/> Prepare beneficiary payout for Finance review</h3>
   <p className="fr-muted">This snapshots the beneficiary name, bank/account or mobile-wallet details, payout method, currency and amount from the selected processing remittance. Finance must approve this exact snapshot before money is sent.</p>
   <div className="fr-form-grid">
    <label className="fr-admin-note">Processing remittance<select value={instructionForm.requestId} onChange={e=>setInstructionForm(v=>({...v,requestId:e.target.value}))}><option value="">Select remittance</option>{processingRequests.map(r=><option key={r.id} value={r.id}>{r.remittance_reference||r.id.slice(0,8)} · {fmt(r.total_payable_aed)} · {r.payout_currency} {Number(r.recipient_amount||0).toLocaleString()}</option>)}</select></label>
    {field('Payout partner',instructionForm.partner,v=>setInstructionForm(x=>({...x,partner:v})),{placeholder:'Partner name'})}
    <button className="fr-primary" disabled={busy||!instructionForm.requestId||!instructionForm.partner.trim()} onClick={prepareInstruction}>Prepare for Finance verification</button>
   </div>
  </div>}
  <div className="fr-panel">
   <h3 className="fr-panel-title">Beneficiary payout instructions</h3>
   {loading?<p className="fr-muted">Loading payout instructions…</p>:instructions.length?instructions.map(i=><div className="fr-admin-record" key={i.id}>
    <div className="fr-admin-record-head"><div><b>{i.recipient_name} · {i.partner_name}</b><small>Request {i.remittance_request_id} · {i.payout_currency} {Number(i.payout_amount).toLocaleString()} · {i.payout_method}</small></div>{status(i.status)}</div>
    <div className="fr-admin-grid"><span>Country: {i.country_code}</span><span>Bank: {i.bank_name||'—'}</span><span>Account: {i.bank_account_reference||i.iban||i.mobile_number||'—'}</span><span>SWIFT / routing: {i.swift_bic||i.routing_code||'—'}</span><span>City / branch: {[i.city,i.branch_name].filter(Boolean).join(' / ')||'—'}</span><span>Prepared by: {i.prepared_by}</span><span>Finance verified by: {i.verified_by||'—'}</span></div>
    {role==='finance'&&i.status==='pending_verification'&&<div className="fr-admin-actions">{action('Approve bank details and amount',()=>verifyInstruction(i.id,'approve'),'success')}{action('Reject payout instruction',()=>verifyInstruction(i.id,'reject'),'danger')}</div>}
    {i.status==='approved'&&role==='super_admin'&&<p className="fr-muted">Finance approved this instruction. Super Admin may now send the payout and record the partner reference and evidence below.</p>}
    {i.status==='verified_paid'&&<p className="fr-muted">Payout evidence independently verified by Finance on {dt(i.payout_verified_at)}.</p>}
   </div>):<p className="fr-empty">No payout instructions prepared.</p>}
  </div>
  {role==='super_admin'&&<div className="fr-panel fr-form-panel">
   <h3 className="fr-panel-title"><FileCheck2 size={18}/> Record payout after external payment</h3>
   <p className="fr-muted">Select an instruction already approved by Finance. Only then can Super Admin record the actual partner transfer and upload evidence.</p>
   <div className="fr-form-grid">
    <label className="fr-admin-note">Finance-approved instruction<select value={payoutForm.requestId} onChange={e=>{const i=approvedInstructions.find(x=>x.remittance_request_id===e.target.value);setPayoutForm(v=>({...v,requestId:e.target.value,partner:i?.partner_name||'',currency:i?.payout_currency||'',amount:String(i?.payout_amount||'')}))}}><option value="">Select approved instruction</option>{approvedInstructions.map(i=><option key={i.id} value={i.remittance_request_id}>{i.recipient_name} · {i.partner_name} · {i.payout_currency} {Number(i.payout_amount).toLocaleString()}</option>)}</select></label>
    {field('Payout partner',payoutForm.partner,v=>setPayoutForm(x=>({...x,partner:v})),{placeholder:'Partner name'})}
    {field('Partner transaction reference',payoutForm.reference,v=>setPayoutForm(x=>({...x,reference:v})))}
    {field('Payout currency',payoutForm.currency,v=>setPayoutForm(x=>({...x,currency:v})),{placeholder:'INR / PKR'})}
    {field('Beneficiary payout amount',payoutForm.amount,v=>setPayoutForm(x=>({...x,amount:v})),{type:'number',min:'0.01',step:'0.01'})}
    {fileField('Payout evidence (required)',payoutFile,setPayoutFile)}
    <button className="fr-primary" disabled={busy||!payoutForm.requestId||!payoutFile||!payoutForm.reference.trim()} onClick={recordPayout}><Upload size={16}/> Record completed partner payout</button>
   </div>
  </div>}
  <div className="fr-panel">
   <h3 className="fr-panel-title">Payout attempts</h3>
   {loading?<p className="fr-muted">Loading payout records…</p>:payouts.length?payouts.map(p=><div className="fr-admin-record" key={p.id}>
    <div className="fr-admin-record-head"><div><b>{p.partner_name} · {p.partner_transaction_reference}</b><small>Request {p.remittance_request_id} · {Number(p.payout_amount||0).toLocaleString()} {p.payout_currency} · {dt(p.recorded_at)}</small></div>{status(p.status)}</div>
    <div className="fr-admin-grid"><span>Recorded by: {p.recorded_by}</span><span>Verified by: {p.verified_by||'—'}</span><span>Evidence: {p.evidence_storage_path}</span></div>
    {role==='finance'&&p.status==='reported_paid'&&action('Verify payout evidence',()=>verifyPayout(p.id),'success')}
   </div>):<p className="fr-empty">No partner payout attempts recorded.</p>}
  </div>
  {role==='super_admin'&&<div className="fr-panel fr-form-panel">
   <h3 className="fr-panel-title"><Banknote size={18}/> Create partner statement batch</h3>
   <p className="fr-muted">Upload the partner statement first. Enter bank receipt separately after the funds are visible in the company bank account.</p>
   <div className="fr-form-grid">
    {field('Partner name',batchForm.partner,v=>setBatchForm(x=>({...x,partner:v})))}
    {field('Partner statement reference',batchForm.reference,v=>setBatchForm(x=>({...x,reference:v})))}
    {field('Statement period start',batchForm.start,v=>setBatchForm(x=>({...x,start:v})),{type:'date'})}
    {field('Statement period end',batchForm.end,v=>setBatchForm(x=>({...x,end:v})),{type:'date'})}
    {field('Statement total (AED)',batchForm.total,v=>setBatchForm(x=>({...x,total:v})),{type:'number',min:'0.01',step:'0.01'})}
    {fileField('Partner statement evidence (required)',statementFile,setStatementFile)}
    <button className="fr-primary" disabled={busy||!statementFile} onClick={createBatch}><Upload size={16}/> Create statement batch</button>
   </div>
  </div>}
  <div className="fr-panel">
   <h3 className="fr-panel-title">Settlement batches</h3>
   {loading?<p className="fr-muted">Loading batches…</p>:batches.length?<div className="fr-admin-record">
    <label className="fr-admin-note">Select batch<select value={selectedBatch} onChange={e=>setSelectedBatch(e.target.value)}>{batches.map(b=><option key={b.id} value={b.id}>{b.partner_name} · {b.partner_statement_reference} · {b.status}</option>)}</select></label>
    {selectedBatchRow&&<>
     <div className="fr-admin-record-head"><div><b>{selectedBatchRow.partner_name} · {selectedBatchRow.partner_statement_reference}</b><small>{selectedBatchRow.statement_period_start||'—'} to {selectedBatchRow.statement_period_end||'—'} · Recorded {dt(selectedBatchRow.recorded_at)}</small></div>{status(selectedBatchRow.status)}</div>
     <div className="fr-admin-grid"><span>Statement total: <b>{fmt(selectedBatchRow.statement_total_aed)}</b></span><span>Allocated: <b>{fmt(selectedBatchRow.allocated_aed)}</b></span><span>Bank received: <b>{fmt(selectedBatchRow.bank_received_aed)}</b></span><span>Bank reference: {selectedBatchRow.bank_transaction_reference||'—'}</span></div>
     <h4>Settlement allocations</h4>
     {allocations.length?allocations.map(a=><div className="fr-admin-grid" key={a.id}><span>{a.partner_transaction_reference}</span><span>{fmt(a.allocated_amount_aed)}</span></div>):<p className="fr-muted">No allocations yet.</p>}
     {['recorded','under_review'].includes(selectedBatchRow.status)&&<>
      {role==='super_admin'&&<div className="fr-form-grid">
       <label className="fr-admin-note">Verified payout to allocate<select value={selectedPayout} onChange={e=>setSelectedPayout(e.target.value)}><option value="">Select verified payout</option>{verifiedPayouts.filter(p=>p.partner_name.toLowerCase()===selectedBatchRow.partner_name.toLowerCase()).map(p=><option key={p.id} value={p.id}>{p.partner_transaction_reference} · {p.payout_currency} {Number(p.payout_amount).toLocaleString()}</option>)}</select></label>
       {field('Allocation amount (AED)',allocationAmount,setAllocationAmount,{type:'number',min:'0.01',step:'0.01'})}
       <button className="fr-primary" disabled={busy||!selectedPayout||Number(allocationAmount)<=0} onClick={allocate}><ArrowRightLeft size={16}/> Allocate verified payout</button>
      </div>}
     </>}
     {['recorded','under_review','short_paid','overpaid'].includes(selectedBatchRow.status)&&<>
      {role==='super_admin'&&<><h4>Record / update bank receipt</h4><p className="fr-muted">Enter the cumulative amount received for this batch, not only the latest instalment. For short-paid or overpaid batches this reopens the batch for a fresh independent review.</p></>}
      {role==='super_admin'&&<div className="fr-form-grid">
       {field('Cumulative bank receipt (AED)',bankForm.amount,v=>setBankForm(x=>({...x,amount:v})),{type:'number',min:'0',step:'0.01'})}
       {field('Bank transaction reference',bankForm.reference,v=>setBankForm(x=>({...x,reference:v})))}
       {fileField('Bank receipt evidence (required)',bankFile,setBankFile)}
       <button className="fr-primary" disabled={busy||!bankFile||!bankForm.reference.trim()||bankForm.amount===''} onClick={recordBankReceipt}><Upload size={16}/> Save bank receipt</button>
      </div>}
     </>}
     {role==='finance'&&['recorded','under_review'].includes(selectedBatchRow.status)&&action('Independently verify settlement',verifyBatch,'success')}
     {selectedBatchRow.verified_by&&<p className="fr-muted">Verified by {selectedBatchRow.verified_by} at {dt(selectedBatchRow.verified_at)}. {selectedBatchRow.verification_notes||''}</p>}
    </>}
   </div>:<p className="fr-empty">No partner settlement batches created.</p>}
  </div>
  <div className="fr-panel">
   <h3 className="fr-panel-title"><ShieldCheck size={18}/> Finance audit trail</h3>
   <p className="fr-muted">Latest 100 finance events. Records include the acting account, event type, affected record and supporting metadata.</p>
   {loading?<p className="fr-muted">Loading audit events…</p>:auditEvents.length?auditEvents.map(event=><div className="fr-admin-record" key={event.id}>
    <div className="fr-admin-record-head"><div><b>{String(event.event_type||'finance event').replaceAll('_',' ')}</b><small>{dt(event.created_at)} · Actor {event.actor_id}</small></div><span>{event.object_type}</span></div>
    <div className="fr-admin-grid"><span>Record ID: {event.object_id}</span><span>Event ID: {event.id}</span></div>
    <pre className="fr-muted" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',fontSize:12}}>{JSON.stringify(event.details||{},null,2)}</pre>
   </div>):<p className="fr-empty">No finance audit events recorded yet.</p>}
  </div>
 </section>;
}
