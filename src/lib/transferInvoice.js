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
const FLASH_REMIT_LOGO_JPEG_BASE64 = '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';
const NAVY = [0.035,0.09,0.20], BLUE = [0.06,0.24,0.48], TEAL = [0.10,0.72,0.68];
const INK = [0.12,0.17,0.24], MUTED = [0.40,0.46,0.54], PALE = [0.94,0.96,0.98], LINE = [0.86,0.89,0.92];

function makePdf(pages) {
  const logoHex = Array.from(atob(FLASH_REMIT_LOGO_JPEG_BASE64), ch => ch.charCodeAt(0).toString(16).padStart(2,'0')).join('') + '>';
  const objects = [];
  const add = s => (objects.push(s), objects.length);
  const catalog = add('');
  const pagesObj = add('');
  const regular = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const bold = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const logo = add(`<< /Type /XObject /Subtype /Image /Width 220 /Height 144 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${logoHex.length} >>\\nstream\\n${logoHex}\\nendstream`);
  const kids = [];
  for (const commands of pages) {
    const stream = commands.join('\\n');
    const content = add(`<< /Length ${stream.length} >>\\nstream\\n${stream}\\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${regular} 0 R /F2 ${bold} 0 R >> /XObject << /Logo ${logo} 0 R >> >> /Contents ${content} 0 R >>`));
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
  rect(0,0,595,150,NAVY); rect(0,146,595,4,TEAL);
  // Official Flash Remit logo supplied by the company, embedded in the PDF.
  c.push('q 165 0 0 108 28 728 cm /Logo Do Q');
  txt(38,137,payout?'BENEFICIARY PAYOUT CONFIRMATION':'TRANSFER CONFIRMATION',11,[1,1,1],'F2');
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
  const pages=[]; let page=createPage(1,1,payout); let y=payout?174:174;
  const startPage=()=>{pages.push(page.c);page=createPage(pages.length+1,0,payout);y=174;};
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
