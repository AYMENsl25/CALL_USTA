import { activeQuote, matchedMechanic, driverLocation, paymentState, driverAccount, lineItemI18nKey } from '../data/fixtures';

// Real HTML → real PDF (via expo-print), not a mock. Matches the SAD's
// V1 "Digital invoices" feature — this is the actual receipt, not a
// screenshot of one. Takes `t`/`issueSummary`/`isRTL` as params instead
// of importing static fixture strings — the receipt reflects whatever
// language and job details are actually active, not a fixed English
// string computed once at module load (that was a real bug: the old
// version read driverAccount.fleetName before signup ever set it).
export function buildReceiptHtml(
  t: (key: string, vars?: Record<string, string | number>) => string,
  issueSummary: string,
  isRTL = false
) {
  const paidViaLabel: Record<string, string> = {
    card: t('payment.securedByStripe'),
    comcheck: t('payment.comcheckLabel'),
    fleet: t('payment.fleetNoteNamed', { fleet: driverAccount.fleetName || 'fleet' }),
  };

  const rows = activeQuote.lineItems
    .map((li) => `<tr><td>${t(lineItemI18nKey[li.key] ?? li.key)}</td><td style="text-align:right">$${li.amount.toFixed(2)}</td></tr>`)
    .join('');

  return `
  <html dir="${isRTL ? 'rtl' : 'ltr'}">
    <head>
      <meta charset="utf-8" />
      <style>
        body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #201d18; padding: 40px; }
        h1 { font-size: 22px; letter-spacing: 1px; margin: 0 0 4px; }
        .tag { color: #a83f15; font-size: 13px; margin-bottom: 28px; }
        .meta { color: #7a7468; font-size: 13px; margin-bottom: 24px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
        td { padding: 8px 0; font-size: 14px; border-bottom: 1px dashed #ddd6c6; }
        .total td { border-top: 2px solid #201d18; border-bottom: none; font-weight: 700; font-size: 16px; padding-top: 12px; }
        .footer { margin-top: 32px; font-size: 12px; color: #7a7468; }
      </style>
    </head>
    <body>
      <h1>Call Usta</h1>
      <div class="tag">${t('home.tag')}</div>
      <div class="meta">
        ${t('invoice.jobCompleted')} · ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}<br/>
        ${matchedMechanic.name} · ${driverLocation}<br/>
        ${issueSummary}
      </div>
      <table>
        ${rows}
        <tr class="total"><td>${t('invoice.totalPaid')}</td><td style="text-align:right">$${activeQuote.total.toFixed(2)}</td></tr>
      </table>
      <div class="footer">${paidViaLabel[paymentState.method] ?? paidViaLabel.card} · ${t('invoice.signedOnCompletion')} · Call Usta Inc.</div>
    </body>
  </html>`;
}
