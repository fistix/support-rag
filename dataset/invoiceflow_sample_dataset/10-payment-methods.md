# Payment Methods & Processing

InvoiceFlow supports multiple payment methods to make it easy for your clients to pay invoices. This document explains all available payment options and how they work.

## Supported Payment Methods

### Credit Cards
**Supported Cards:**
- Visa
- Mastercard
- American Express
- Discover (US only)

**Processing:**
- Payments are processed instantly
- Funds are available immediately in your account
- Automatic invoice status updates
- Payment receipts sent automatically

**Fees:**
- 2.9% + $0.30 per transaction
- Fees are deducted from payment amount
- Transparent fee display for clients

**Security:**
- PCI DSS Level 1 compliant
- 3D Secure authentication (when required by bank)
- Fraud detection and prevention
- Secure tokenization (we never store full card numbers)

### Bank Transfers

**Supported Methods:**
- **ACH (US):** Automated Clearing House transfers
- **SEPA (Europe):** Single Euro Payments Area transfers
- **BACS (UK):** Bankers' Automated Clearing Services

**Processing:**
- Payments take 3-5 business days to process
- Automatic reconciliation when payment received
- Lower fees than credit cards
- Ideal for large transactions

**Fees:**
- 1% per transaction
- Minimum fee: $0.50
- Maximum fee: $10.00 per transaction

**Requirements:**
- Client must have bank account in supported region
- Bank account verification may be required
- Some banks may charge additional fees

### PayPal

**Availability:**
- Available in select regions
- Requires PayPal Business account
- Subject to PayPal's terms and conditions

**Processing:**
- Payments typically process within 1-2 business days
- Automatic invoice status updates
- PayPal handles all payment processing

**Fees:**
- 2.9% + $0.30 per transaction
- Additional PayPal fees may apply
- Check PayPal's current fee structure

## Setting Up Payment Processing

### Stripe Integration (Recommended)

**Step 1: Create Stripe Account**
1. Go to "Settings" → "Payments" → "Connect Stripe"
2. You'll be redirected to Stripe to create or connect an account
3. Complete Stripe's verification process

**Step 2: Verify Account**
- Provide business information
- Verify bank account for payouts
- Complete identity verification (KYC)
- Typically takes 1-2 business days

**Step 3: Activate Payment Methods**
- Enable credit card processing
- Enable bank transfers (if desired)
- Configure payout schedule (daily, weekly, monthly)

**Step 4: Test Payments**
- Use Stripe test mode to test payment flow
- Verify invoice status updates correctly
- Test different payment methods

### PayPal Integration

**Step 1: Connect PayPal**
1. Go to "Settings" → "Payments" → "Connect PayPal"
2. Log in to your PayPal Business account
3. Authorize InvoiceFlow to process payments

**Step 2: Configure Settings**
- Set default currency
- Configure payout preferences
- Set up payment notifications

**Note:** PayPal integration is available in limited regions. Check with support for availability in your area.

## Payment Processing Flow

### For Your Clients

1. **Receive Invoice:**
   - Client receives email with invoice
   - Invoice includes "Pay Now" button

2. **Click Pay Now:**
   - Redirected to secure payment page
   - Sees invoice details and amount
   - Chooses payment method

3. **Complete Payment:**
   - Enters payment information
   - Completes authentication (if required)
   - Confirms payment

4. **Payment Confirmation:**
   - Receives payment confirmation email
   - Invoice marked as paid automatically
   - Receipt available for download

### For You

1. **Payment Notification:**
   - Receive email notification when payment received
   - Invoice status updates to "Paid"
   - Payment appears in dashboard

2. **Funds Availability:**
   - **Credit cards:** Available immediately
   - **Bank transfers:** 3-5 business days
   - **PayPal:** 1-2 business days

3. **Payouts:**
   - Funds transferred to your connected bank account
   - Payout schedule: Daily, weekly, or monthly (configurable)
   - Payout history available in dashboard

## Payment Security

### Security Measures
- **Encryption:** All payment data encrypted in transit and at rest
- **PCI Compliance:** PCI DSS Level 1 certified
- **Tokenization:** Card numbers never stored on our servers
- **Fraud Detection:** Advanced fraud detection and prevention
- **3D Secure:** Additional authentication when required

### Client Data Protection
- Client payment information handled by payment processors
- We never see or store full credit card numbers
- All transactions logged for audit purposes
- Compliance with GDPR, CCPA, and other regulations

## Payment Issues & Troubleshooting

### Failed Payments

**Common Reasons:**
- Insufficient funds in client's account
- Expired or invalid payment method
- Bank security blocks
- International transaction restrictions

**What to Do:**
- Contact client to verify payment method
- Ask client to try different payment method
- Check payment gateway status
- Contact support if issue persists

### Payment Not Received

**Check:**
- Payment status in invoice details
- Pending payments section
- Bank transfer processing time (3-5 days)
- Payment gateway status page

**If Payment Missing:**
- Verify client completed payment
- Check for payment gateway issues
- Contact support with invoice number
- We can help reconcile payments

### Refunds

**Processing Refunds:**
- Go to invoice details
- Click "Refund Payment"
- Enter refund amount (full or partial)
- Refund processes within 5-7 business days

**Refund Fees:**
- Payment processing fees are non-refundable
- Refund amount is net of original fees
- Contact support for partial refunds

## Payment Settings

### Default Payment Methods
- Set preferred payment methods per invoice
- Configure which methods to offer clients
- Set default currency for invoices

### Payment Terms
- Configure default payment terms (e.g., "Net 30")
- Set automatic due date calculations
- Customize payment instructions

### Payment Reminders
- Set up automatic reminders for overdue invoices
- Customize reminder messages
- Configure reminder frequency

### Payout Settings
- Choose payout frequency (daily, weekly, monthly)
- Set minimum payout amount
- Configure bank account for payouts

## Fees & Pricing

### Understanding Fees
- Payment processing fees are separate from subscription
- Fees are deducted from payment amount
- Transparent fee display for clients
- You receive net amount after fees

### Fee Structure Summary
- **Credit cards:** 2.9% + $0.30
- **Bank transfers:** 1% (min $0.50, max $10.00)
- **PayPal:** 2.9% + $0.30

### Reducing Fees
- Use bank transfers for large transactions (lower percentage)
- Consider annual plans (no change to processing fees)
- Negotiate volume discounts (contact sales for Business plans)

## International Payments

### Multi-Currency Support
- Create invoices in 25+ currencies
- Automatic currency conversion display
- Support for international clients

### Regional Availability
- Payment methods vary by region
- Some methods only available in specific countries
- Check with support for your region's options

### Currency Conversion
- Clients can pay in their local currency
- Automatic conversion at current exchange rates
- Exchange rate fees may apply (check with payment processor)

## Best Practices

### Payment Collection
- Send invoices promptly after work completion
- Set clear payment terms and due dates
- Follow up on overdue invoices professionally
- Offer multiple payment methods for convenience

### Security
- Never share payment links publicly
- Verify client identity for large transactions
- Monitor payment activity for suspicious patterns
- Keep payment settings secure

### Record Keeping
- Download payment receipts
- Export payment reports regularly
- Keep records for tax purposes
- Reconcile payments with bank statements

## Support

For payment-related questions or issues:
- **Email:** support@invoiceflow.com
- **In-App Chat:** Available for Pro/Business plans
- **Payment Issues:** Include invoice number and payment details

We're here to help ensure smooth payment processing for you and your clients.
