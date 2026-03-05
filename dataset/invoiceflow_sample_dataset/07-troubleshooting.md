# Troubleshooting Guide

This guide helps you resolve common issues with InvoiceFlow. If you can't find a solution here, contact our support team.

## Invoice Issues

### Invoice Not Sending

**Symptoms:** Invoice shows as "draft" or "failed to send" status.

**Solutions:**
1. **Check recipient email address:**
   - Verify the email is correct and properly formatted
   - Check for typos or extra spaces
   - Ensure the email domain is valid (not a test domain)

2. **Check your plan limits:**
   - Free plan: Maximum 3 invoices per month
   - If limit exceeded, upgrade to Pro or wait until next month
   - Check invoice count in your dashboard

3. **Email delivery issues:**
   - Check your spam/junk folder (invoices sometimes land there)
   - Verify your email server isn't blocking InvoiceFlow emails
   - Ask client to whitelist noreply@invoiceflow.com

4. **Technical checks:**
   - Clear browser cache and cookies
   - Try a different browser
   - Check internet connection stability
   - Disable browser extensions that might interfere

5. **Still not working?**
   - Contact support with invoice number and recipient email
   - We can manually resend or investigate delivery issues

### Invoice Not Being Viewed

**Symptoms:** Invoice sent but client hasn't viewed it.

**Solutions:**
1. **Follow up with client:**
   - Send a friendly reminder email
   - Call or message client directly
   - Verify they received the email

2. **Check invoice status:**
   - Status shows "sent" but not "viewed" - client may not have opened email
   - Use "Resend Invoice" feature to send again
   - Consider sending via alternative method (PDF attachment)

3. **Enable read receipts:**
   - Check if read receipts are enabled in invoice settings
   - Some email clients don't support read receipts

### Invoice PDF Not Generating

**Symptoms:** PDF download fails or shows error.

**Solutions:**
1. **Browser issues:**
   - Try a different browser (Chrome, Firefox, Safari)
   - Update browser to latest version
   - Disable pop-up blockers

2. **PDF viewer issues:**
   - Ensure PDF viewer is installed and updated
   - Try downloading instead of opening in browser
   - Clear browser cache

3. **Content issues:**
   - Check for special characters that might cause issues
   - Verify all required fields are filled
   - Try creating a test invoice to isolate the problem

## Payment Issues

### Payment Failed

**Symptoms:** Client payment attempt fails or is declined.

**Common Causes and Solutions:**

1. **Card Declined:**
   - **Insufficient funds:** Client needs to check account balance
   - **Expired card:** Client needs to update card information
   - **Card blocked:** Client should contact their bank
   - **International restrictions:** Some banks block international transactions

2. **Payment Processing Errors:**
   - **Network timeout:** Retry the payment
   - **Payment gateway issue:** Check status.invoiceflow.com for outages
   - **3D Secure failure:** Client needs to complete bank authentication

3. **Bank Transfer Issues:**
   - **Incorrect account details:** Verify bank account information
   - **Processing delays:** Bank transfers can take 3-5 business days
   - **Rejected by bank:** Client should contact their bank

**What to Do:**
- Contact client to verify payment method details
- Ask client to try a different payment method
- Check payment gateway status
- Contact support if issue persists

### Payment Not Showing in Account

**Symptoms:** Client paid but payment not reflected in InvoiceFlow.

**Solutions:**
1. **Check payment status:**
   - Bank transfers can take 3-5 business days to process
   - Credit card payments should appear within minutes
   - Check "Pending Payments" section

2. **Verify payment method:**
   - Ensure client paid through InvoiceFlow payment link
   - Direct bank transfers to your account won't auto-update
   - Manual payment reconciliation may be needed

3. **Reconciliation:**
   - Manually mark invoice as paid if payment confirmed
   - Add payment notes for record-keeping
   - Contact support for payment gateway reconciliation

### Refund Processing

**Symptoms:** Need to refund a payment.

**Solutions:**
1. **Process refund:**
   - Go to invoice details
   - Click "Refund Payment" (if within refund window)
   - Refunds process within 5-7 business days

2. **Partial refunds:**
   - Contact support for partial refunds
   - Provide invoice number and refund amount
   - Support will process manually

## Account Issues

### Account Locked or Suspended

**Symptoms:** Cannot log in, see "Account Suspended" message.

**Common Reasons:**
1. **Suspicious activity detected:**
   - Multiple failed login attempts
   - Unusual access patterns
   - Security system protection

2. **Payment failure:**
   - Failed subscription payment
   - Expired payment method
   - Chargeback filed

3. **Terms violation:**
   - Violation of Terms of Service
   - Fraudulent activity detected
   - Abuse of platform features

**What to Do:**
1. **Check email:** Look for suspension notice with details
2. **Contact support immediately:** support@invoiceflow.com
3. **Provide information:** Account email, issue description
4. **Resolution time:** Typically 24-48 hours for review

### Cannot Log In

**Symptoms:** Login fails with "Invalid credentials" or similar error.

**Solutions:**
1. **Password issues:**
   - Use "Forgot Password" to reset
   - Check for caps lock or keyboard layout issues
   - Ensure no extra spaces in email/password

2. **Account issues:**
   - Verify email address is correct
   - Check if account was cancelled or suspended
   - Try different device or browser

3. **Two-factor authentication:**
   - Verify 2FA code is current (codes expire quickly)
   - Use backup codes if available
   - Contact support to disable 2FA if device lost

4. **Browser issues:**
   - Clear cookies and cache
   - Try incognito/private browsing mode
   - Disable browser extensions

### Email Not Receiving Notifications

**Symptoms:** Not receiving invoice notifications or account emails.

**Solutions:**
1. **Check spam folder:**
   - InvoiceFlow emails sometimes land in spam
   - Mark as "Not Spam" to whitelist

2. **Email filters:**
   - Check email filters that might be blocking messages
   - Whitelist @invoiceflow.com domain

3. **Email settings:**
   - Verify email address in account settings
   - Check notification preferences
   - Ensure email is verified

4. **Email provider issues:**
   - Some email providers block automated emails
   - Try adding noreply@invoiceflow.com to contacts
   - Contact your email provider if issue persists

## Client Management Issues

### Cannot Add Client

**Symptoms:** Error when trying to add new client.

**Solutions:**
1. **Plan limits:**
   - Free plan: Maximum 10 clients
   - Upgrade to Pro for unlimited clients
   - Or archive/delete unused clients

2. **Duplicate clients:**
   - Check if client already exists
   - Use search function to find existing client
   - Merge duplicate entries if needed

3. **Required fields:**
   - Ensure all required fields are filled
   - Check for invalid characters in fields
   - Verify email format is correct

### Client Data Not Saving

**Symptoms:** Changes to client information don't persist.

**Solutions:**
1. **Browser issues:**
   - Refresh page and try again
   - Clear browser cache
   - Try different browser

2. **Permissions:**
   - Verify you have edit permissions (Business plan)
   - Check team role settings
   - Contact account admin if needed

3. **Data validation:**
   - Check for invalid characters or formats
   - Ensure fields don't exceed character limits
   - Verify required fields are completed

## Performance Issues

### Slow Loading or Timeouts

**Symptoms:** Pages load slowly or timeout.

**Solutions:**
1. **Internet connection:**
   - Check internet speed and stability
   - Try different network (mobile hotspot)
   - Restart router/modem

2. **Browser performance:**
   - Close unnecessary tabs
   - Clear browser cache and cookies
   - Update browser to latest version
   - Disable resource-heavy extensions

3. **Account size:**
   - Large accounts (1000+ invoices) may load slower
   - Use filters to narrow results
   - Archive old invoices to improve performance
   - Contact support for account optimization

### Features Not Working

**Symptoms:** Buttons don't respond, features don't load.

**Solutions:**
1. **Browser compatibility:**
   - Use supported browsers: Chrome, Firefox, Safari, Edge (latest versions)
   - Update browser to latest version
   - Disable browser extensions one by one to find conflict

2. **JavaScript issues:**
   - Ensure JavaScript is enabled
   - Check browser console for errors (F12)
   - Try different browser

3. **Cache issues:**
   - Hard refresh: Ctrl+Shift+R (Windows) or Cmd+Shift+R (Mac)
   - Clear browser cache completely
   - Try incognito/private mode

## Still Need Help?

If none of these solutions work:
1. **Contact Support:** support@invoiceflow.com
2. **Include Details:**
   - What you were trying to do
   - What happened (error messages, screenshots)
   - Steps you've already tried
   - Browser and device information
3. **Check Status Page:** status.invoiceflow.com for known issues