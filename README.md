# Flash Remit UAE Website

An independent, responsive Flash Remit website foundation built with React and Vite.

## Run locally

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
```

Vite outputs the production website to `dist/`.

## Netlify deployment

- Production branch: `main`
- Build command: `npm run build`
- Publish directory: `dist`

## Current foundation

- Responsive Flash Remit-branded public homepage
- Transfer calculator preview with destination selection
- Fee display based on the currently specified fee bands
- India/Pakistan reward promotion preview (AED 1,000–4,000; four eligible transfers per customer per calendar month)
- Wallet and wallet-to-wallet experience preview
- How-it-works, destination and FAQ sections

## Important implementation notes

The exchange rates in the homepage are illustrative preview values, not live rates. The calculator is a front-end demonstration and does not initiate a money transfer, debit a wallet, or process a payment.

Authentication, KYC, live FX pricing, wallet ledger, beneficiary management, admin review workflows and reward eligibility enforcement must be connected to trusted backend services before production transactions are enabled. Preserve the existing Supabase project and customer records; do not reset or replace its data. Never put a Supabase service-role key or other server secret in browser code.

This is an original Flash Remit interface informed by common usability patterns in the remittance industry. It does not reuse third-party logos, proprietary source code or branded assets.
