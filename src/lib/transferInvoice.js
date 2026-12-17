const text = value => String(value ?? '').normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[’‘]/g, "'")
  .replace(/[“”]/g, '"')
  .replace(/[–—]/g, '-')
  .replace(/[^\x20-\x7E]/g, '?');

const money = (value, currency = 'AED') => `${currency} ${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dateTimeUae = value => value
  ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dubai', dateStyle: 'long', timeStyle: 'medium', hour12: false }).format(new Date(value)) + ' GST (UAE)'
  : 'Not available';

const wrap = (value, max = 88) => {
  const words = text(value).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    if (!word) continue;
    if ((line + ' ' + word).trim().length > max && line) {
      lines.push(line);
      line = word;
    } else line = (line ? line + ' ' : '') + word;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
};

const escapePdf = value => text(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

function buildPdf(lines) {
  const pages = [];
  for (let i = 0; i < lines.length; i += 46) pages.push(lines.slice(i, i + 46));
  const objects = [];
  const add = value => { objects.push(value); return objects.length; };
  const catalogId = add('');
  const pagesId = add('');
  const fontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const pageIds = [];
  const contentIds = [];
  for (const pageLines of pages) {
    const commands = ['BT', '/F1 10 Tf', '48 790 Td', '13 TL'];
    pageLines.forEach((line, index) => {
      if (index > 0) commands.push('T*');
      commands.push(`(${escapePdf(line)}) Tj`);
    });
    commands.push('ET');
    const stream = commands.join('\n');
    const contentId = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const pageId = add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`);
    contentIds.push(contentId);
    pageIds.push(pageId);
  }
  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map(id => id + ' 0 R').join(' ')}] /Count ${pageIds.length} >>`;
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach(offset => { pdf += String(offset).padStart(10, '0') + ' 00000 n \n'; });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

export function downloadTransferInvoice(transfer) {
  const fee = Number(transfer.fee_aed || 0);
  const vatIncluded = fee > 0 ? fee * 5 / 105 : 0;
  const hasSnapshot = Boolean(transfer.invoice_snapshot_at);
  const recipientName = transfer.recipient_name_snapshot || transfer.recipient_name;
  const countryName = transfer.country_name_snapshot || transfer.country_name;
  const payoutMethod = transfer.payout_method_snapshot || transfer.payout_method;
  const bankName = transfer.bank_name_snapshot || transfer.bank_name;
  const accountReference = transfer.bank_account_reference_snapshot || transfer.bank_account_reference;
  const iban = transfer.iban_snapshot || transfer.iban;
  const swiftBic = transfer.swift_bic_snapshot || transfer.swift_bic;
  const mobileNumber = transfer.mobile_number_snapshot || transfer.mobile_number;
  const city = transfer.city_snapshot || transfer.city;
  const accountType = transfer.account_type_snapshot || transfer.account_type;
  const routingCode = transfer.routing_code_snapshot || transfer.routing_code;
  const branchName = transfer.branch_name_snapshot || transfer.branch_name;
  const senderNationality = transfer.sender_nationality_snapshot;
  const reference = transfer.remittance_reference || (transfer.demo_only ? 'DEMO-' : 'FR-') + String(transfer.id || '').slice(0, 12).toUpperCase();
  const lines = [];
  const add = (label, value) => lines.push(...wrap(`${label}: ${value || 'Not recorded'}`));
  lines.push('FLASH REMIT');
  lines.push('INTERNATIONAL TRANSFER RECEIPT');
  lines.push(transfer.transaction_environment === 'test' ? 'TEST MODE - DEMONSTRATION ONLY - NO REAL MONEY MOVED' : 'CUSTOMER TRANSFER RECEIPT');
  lines.push('');
  add('Transaction reference', reference);
  add('Transaction ID', transfer.id);
  add('Transfer status', String(transfer.status || 'pending').replaceAll('_', ' ').toUpperCase());
  add('Transfer date and time', dateTimeUae(transfer.created_at));
  add('Time zone', 'Asia/Dubai (GST, UTC+04:00)');
  lines.push('');
  lines.push('SENDER AND TRANSFER ORIGIN');
  add('Transfer origin', 'United Arab Emirates (UAE)');
  add('Sender home country / nationality', senderNationality || 'Not recorded at transaction time');
  lines.push('');
  lines.push('BENEFICIARY AND DESTINATION');
  add('Beneficiary name', recipientName);
  add('Destination country', countryName || transfer.country_code_snapshot || transfer.country_code);
  add('Payout method', payoutMethod);
  add('Bank name', bankName);
  add('Bank account number', accountReference);
  add('IBAN', iban);
  add('SWIFT / BIC', swiftBic);
  add('IFSC / routing code', routingCode);
  add('Branch', branchName);
  add('Account type', accountType);
  add('Beneficiary city', city);
  add('Mobile wallet / payout mobile', mobileNumber);
  if (!hasSnapshot) lines.push('NOTE: Beneficiary banking details were not snapshotted for this older transfer.');
  lines.push('');
  lines.push('TRANSFER AMOUNTS');
  add('Amount sent', money(transfer.amount_aed));
  add('Service fee (including VAT)', money(fee));
  add('VAT included in fee (5%)', money(vatIncluded));
  add('Total amount payable', money(transfer.total_payable_aed));
  add('Exchange rate', `1 AED = ${Number(transfer.exchange_rate || 0).toLocaleString('en-US', { maximumFractionDigits: 8 })} ${transfer.payout_currency || ''}`);
  add('Destination amount', money(transfer.recipient_amount, transfer.payout_currency || ''));
  if (transfer.reward_mode && transfer.reward_mode !== 'none') {
    add('Reward option', transfer.reward_mode.replaceAll('_', ' '));
    add('Reward amount', money(transfer.reward_amount_local, transfer.reward_currency || transfer.payout_currency || ''));
  }
  lines.push('');
  if (transfer.receipt_type === 'payout') {
    lines.unshift('BENEFICIARY PAYOUT CONFIRMATION');
    lines.push('');
    add('Payout status', 'COMPLETED - DEMO ONLY');
    add('Payment method', String(transfer.payout_payment_method || '').toUpperCase());
    add('UTR / transaction reference', transfer.payout_transaction_reference);
    add('Actual payment date and time', dateTimeUae(transfer.payout_paid_at));
    add('Beneficiary payout amount', money(transfer.recipient_amount, transfer.payout_currency || 'INR'));
    add('Beneficiary', transfer.recipient_name);
    add('Destination', transfer.country_name || transfer.country_code);
    lines.push('');
    lines.push('Flash Remit-generated demo payout confirmation based on evidence entered and verified in the demo workflow.');
    lines.push('This is not a bank-issued receipt or proof of a real payment. No real funds were moved.');
  } else {
  lines.push('This document records the transaction details held by Flash Remit.');
  if (transfer.transaction_environment === 'test') lines.push('This is a test receipt only. It is not proof of payment or beneficiary payout.');
  lines.push(hasSnapshot ? 'Beneficiary banking details shown are the details saved at transfer confirmation.' : 'Historical beneficiary details may not match the details currently saved in the customer profile.');
  lines.push('Generated in the Flash Remit customer portal.');
  }
  const blob = buildPdf(lines);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Flash-Remit-Receipt-${text(reference).replace(/[^A-Za-z0-9_-]/g, '-')}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
