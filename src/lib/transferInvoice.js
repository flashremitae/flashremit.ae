const clean = value => String(value ?? '').normalize('NFKD')
  .replace(/[\\u0300-\\u036f]/g, '').replace(/[’‘]/g, "'")
  .replace(/[“”]/g, '"').replace(/[–—]/g, '-')
  .replace(/[^\\x20-\\x7E]/g, '?');

const money = (value, currency = 'AED') => `${currency} ${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dateTimeUae = value => value
  ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dubai', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(value)) + ' GST (UAE)'
  : 'Not available';
const generatedAt = () => dateTimeUae(new Date());

const esc = value => clean(value).replace(/\\/g, '\\\\').replace(/\\(/g, '\\(').replace(/\\)/g, '\\)');
const rgb = (r,g,b) => `${r} ${g} ${b}`;
const NAVY = [0.035,0.09,0.20], BLUE = [0.06,0.24,0.48], TEAL = [0.10,0.72,0.68];
const INK = [0.12,0.17,0.24], MUTED = [0.40,0.46,0.54], PALE = [0.94,0.96,0.98], LINE = [0.86,0.89,0.92];

function makePdf(pages) {
  const objects = [];
  const add = s => (objects.push(s), objects.length);
  const catalog = add('');
  const pagesObj = add('');
  const regular = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const bold = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const kids = [];
  for (const commands of pages) {
    const stream = commands.join('\\n');
    const content = add(`<< /Length ${stream.length} >>\\nstream\\n${stream}\\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${regular} 0 R /F2 ${bold} 0 R >> >> /Contents ${content} 0 R >>`));
  }
  objects[catalog-1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objects[pagesObj-1] = `<< /Type /Pages /Kids [${kids.map(x=>x+' 0 R').join(' ')}] /Count ${kids.length} >>`;
  let pdf='%PDF-1.4\\n'; const offsets=[0];
  objects.forEach((o,i)=>{offsets.push(pdf.length);pdf+=`${i+1} 0 obj\\n${o}\\nendobj\\n`;});
  const xref=pdf.length; pdf+=`xref\\n0 ${objects.length+1}\\n0000000000 65535 f \\n`;
  offsets.slice(1).forEach(n=>pdf+=String(n).padStart(10,'0')+' 00000 n \\n');
  pdf+=`trailer\\n<< /Size ${objects.length+1} /Root ${catalog} 0 R >>\\nstartxref\\n${xref}\\n%%EOF`;
  return new Blob([pdf],{type:'application/pdf'});
}

function createPage(pageNo, total, payout) {
  const c=[];
  const rect=(x,y,w,h,color)=>c.push(`q ${rgb(...color)} rg ${x} ${842-y-h} ${w} ${h} re f Q`);
  const line=(x1,y1,x2,y2,color=LINE,width=0.7)=>c.push(`q ${rgb(...color)} RG ${width} w ${x1} ${842-y1} m ${x2} ${842-y2} l S Q`);
  const txt=(x,y,s,size=9,color=INK,font='F1')=>c.push(`BT /${font} ${size} Tf ${rgb(...color)} rg 1 0 0 1 ${x} ${842-y} Tm (${esc(s)}) Tj ET`);
  const wrapped=(s,max=72)=>{const words=clean(s).split(/\\s+/);const out=[];let v='';for(const w of words){if((v+' '+w).trim().length>max&&v){out.push(v);v=w;}else v=(v?v+' ':'')+w;}if(v)out.push(v);return out;};
  rect(0,0,595,116,NAVY); rect(0,112,595,4,TEAL);
  // A simple vector FR brand mark, not a third-party or bank logo.
  c.push(`q ${rgb(...TEAL)} rg 38 754 42 42 re f Q`);
  txt(44,61,'FR',19,[1,1,1],'F2');
  txt(92,47,'FLASH REMIT',19,[1,1,1],'F2');
  txt(92,66,'INTERNATIONAL TRANSFER SERVICES',7,[0.78,0.85,0.92],'F2');
  txt(38,91,payout?'BENEFICIARY PAYOUT CONFIRMATION':'TRANSFER CONFIRMATION',11,[1,1,1],'F2');
  txt(390,46,'CUSTOMER DOCUMENT',7,[0.78,0.85,0.92],'F2');
  txt(390,64,'Generated '+generatedAt(),7,[1,1,1]);
  if(payout){rect(38,130,519,28,[1,0.95,0.86]);txt(50,148,'TEST MODE - DEMONSTRATION ONLY - NO REAL MONEY MOVED',8,[0.48,0.30,0.02],'F2');}
  return {c,rect,line,txt,wrapped};
}

export function downloadTransferInvoice(transfer) {
  const payout=transfer.receipt_type==='payout';
  const fee=Number(transfer.fee_aed||0), vat=fee>0?fee*5/105:0;
  const reference=transfer.remittance_reference||((transfer.demo_only||transfer.transaction_environment==='test')?'DEMO-':'FR-')+String(transfer.id||'').slice(0,12).toUpperCase();
  const beneficiary=transfer.recipient_name_snapshot||transfer.recipient_name||'Not recorded';
  const country=transfer.country_name_snapshot||transfer.country_name||transfer.country_code_snapshot||transfer.country_code||'Not recorded';
  const details=[
    ['Transaction reference',reference],['Transaction ID',transfer.id],['Transfer status',String(transfer.status||'pending').replaceAll('_',' ').toUpperCase()],
    ['Transfer date and time (UAE)',dateTimeUae(transfer.created_at)],['Time zone','Asia/Dubai (GST, UTC+04:00)'],
    ['Transfer origin','United Arab Emirates (UAE)'],['Sender nationality',transfer.sender_nationality_snapshot||'Not recorded'],
    ['Beneficiary name',beneficiary],['Destination country',country],['Payout method',transfer.payout_method_snapshot||transfer.payout_method],
    ['Bank name',transfer.bank_name_snapshot||transfer.bank_name],['Bank account number',transfer.bank_account_reference_snapshot||transfer.bank_account_reference],
    ['IBAN',transfer.iban_snapshot||transfer.iban],['SWIFT / BIC',transfer.swift_bic_snapshot||transfer.swift_bic],
    ['IFSC / routing code',transfer.routing_code_snapshot||transfer.routing_code],['Branch',transfer.branch_name_snapshot||transfer.branch_name],
    ['Account type',transfer.account_type_snapshot||transfer.account_type],['Beneficiary city',transfer.city_snapshot||transfer.city],
    ['Mobile wallet / payout mobile',transfer.mobile_number_snapshot||transfer.mobile_number],
    ['Amount sent',money(transfer.amount_aed)],['Service fee (including VAT)',money(fee)],['VAT included in fee (5%)',money(vat)],
    ['Total amount payable',money(transfer.total_payable_aed)],
    ['Exchange rate',`1 AED = ${Number(transfer.exchange_rate||0).toLocaleString('en-US',{maximumFractionDigits:8})} ${transfer.payout_currency||''}`],
    ['Destination amount',money(transfer.recipient_amount,transfer.payout_currency||'')],
  ];
  if(payout) details.push(
    ['Payout status','COMPLETED - DEMO ONLY'],['Payment method',String(transfer.payout_payment_method||'').replaceAll('_',' ').toUpperCase()],
    ['UTR / transaction reference',transfer.payout_transaction_reference],['Actual payment date and time (UAE)',dateTimeUae(transfer.payout_paid_at)],
    ['Beneficiary payout amount',money(transfer.recipient_amount,transfer.payout_currency||'INR')]
  );
  if(transfer.reward_mode&&transfer.reward_mode!=='none') details.push(['Reward option',transfer.reward_mode],['Reward amount',money(transfer.reward_amount_local,transfer.reward_currency||transfer.payout_currency)]);
  const sections=payout?[
    ['TRANSACTION IDENTIFICATION',details.slice(0,5)],
    ['SENDER AND TRANSFER ORIGIN',details.slice(5,7)],
    ['BENEFICIARY AND BANK DETAILS',details.slice(7,19)],
    ['TRANSFER AMOUNTS',details.slice(19,25)],
    ['BENEFICIARY PAYOUT DETAILS',details.slice(25)]
  ]:[
    ['TRANSACTION IDENTIFICATION',details.slice(0,5)],
    ['SENDER AND TRANSFER ORIGIN',details.slice(5,7)],
    ['BENEFICIARY AND BANK DETAILS',details.slice(7,19)],
    ['TRANSFER AMOUNTS',details.slice(19)]
  ];
  const pages=[]; let page=createPage(1,1,payout); let y=payout?184:138;
  const startPage=()=>{pages.push(page.c);page=createPage(pages.length+1,0,payout);y=payout?184:138;};
  for(const [heading,rows] of sections){
    if(y>710) startPage();
    page.rect(38,y,519,22,PALE);page.txt(49,y+15,heading,8,BLUE,'F2');y+=31;
    for(const [label,value] of rows){
      const val=value==null||value===''?'Not recorded':String(value);
      const chunks=page.wrapped(val,48);
      const h=Math.max(23,chunks.length*11+9);
      if(y+h>760) startPage();
      page.txt(49,y+13,label,7,MUTED,'F2');
      chunks.forEach((chunk,i)=>page.txt(285,y+13+i*11,chunk,8,INK,'F2'));
      page.line(49,y+h-3,546,y+h-3); y+=h;
    }
    y+=9;
  }
  if(y>755)startPage();
  page.rect(38,y+5,519,1,TEAL);y+=22;
  const note=payout
    ?'This Flash Remit-generated demonstration confirms payout details entered and independently verified in the demo workflow. It is not issued by a bank and is not proof of a real payment.'
    :'This document records transaction details held by Flash Remit. For test transactions it is not proof of payment or beneficiary payout.';
  page.wrapped(note,112).forEach((s,i)=>page.txt(40,y+i*11,s,7,MUTED));
  y+=page.wrapped(note,112).length*11+12;
  page.txt(40,y,'Flash Remit | Customer-generated document | '+generatedAt(),7,MUTED);
  pages.push(page.c);
  const blob=makePdf(pages);
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=`Flash-Remit-${payout?'Payout-Confirmation':'Transfer-Receipt'}-${clean(reference).replace(/[^A-Za-z0-9_-]/g,'-')}.pdf`;
  document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),2000);
}
