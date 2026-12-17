import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Loads the Apps Script file and pulls out its pure helper functions.
const source = readFileSync('tools/payment-sync/Code.gs', 'utf8');
const lib = new Function(
  `${source}; return { parseCreditEmail, normalizeUtr, toDriveViewUrl, isTrustedBankMail };`
)() as {
  parseCreditEmail: (t: string) => { amount: number; utr: string } | null;
  normalizeUtr: (v: string) => string;
  toDriveViewUrl: (u: string) => string;
  isTrustedBankMail: (h: string, from: string, d: string[], dkim: boolean) => boolean;
};

describe('payment-sync: credit email parsing', () => {
  it('reads amount and UTR from typical bank alerts', () => {
    expect(
      lib.parseCreditEmail('Rs.49.00 is successfully credited to your account by VPA a@upi. UPI reference number is 634512987654.')
    ).toEqual({ amount: 49, utr: '634512987654' });
    expect(lib.parseCreditEmail('A/C XXXX1234 Credited by Rs 1,249.50 UPI Ref No 412356789012')).toEqual({
      amount: 1249.5,
      utr: '412356789012',
    });
  });
  it('never trusts debits, mixed alerts or alerts without a UTR', () => {
    expect(lib.parseCreditEmail('Rs.49.00 debited from account. UPI Ref 634512987654')).toBeNull();
    expect(lib.parseCreditEmail('Rs.49 debited and credited UPI/CR/634512987654')).toBeNull();
    expect(lib.parseCreditEmail('Rs 49 credited to your account today.')).toBeNull();
  });
  it('normalizes UTR typed with spaces', () => {
    expect(lib.normalizeUtr('UTR 4123 5678-9012')).toBe('412356789012');
  });
});

describe('payment-sync: delivery link and sender trust', () => {
  it('turns a Drive download link into the viewer link the store uses', () => {
    expect(lib.toDriveViewUrl('https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMn')).toBe(
      'https://drive.google.com/file/d/1AbCdEfGhIjKlMn/view'
    );
    expect(lib.toDriveViewUrl('https://example.com/a.pdf')).toBe('');
  });
  const ok = 'Authentication-Results: mx.google.com;\n dkim=pass header.i=@hdfcbank.net;\n spf=pass\n';
  it('trusts only the bank domain with a passing DKIM', () => {
    expect(lib.isTrustedBankMail(ok, 'HDFC <alerts@hdfcbank.net>', ['hdfcbank.net'], true)).toBe(true);
    expect(lib.isTrustedBankMail('Authentication-Results: mx;\n dkim=fail header.i=@hdfcbank.net\n', 'a <a@hdfcbank.net>', ['hdfcbank.net'], true)).toBe(false);
    expect(lib.isTrustedBankMail(ok, 'Bob <bob@gmail.com>', ['hdfcbank.net'], true)).toBe(false);
  });
  it('rejects look-alike domains and display-name tricks', () => {
    expect(lib.isTrustedBankMail('Authentication-Results: mx;\n dkim=pass header.d=hdfcbank.net.evil.com\n', 'H <a@hdfcbank.net>', ['hdfcbank.net'], true)).toBe(false);
    expect(lib.isTrustedBankMail('', 'a@hdfcbank.net <x@evil.com>', ['hdfcbank.net'], false)).toBe(false);
    expect(lib.isTrustedBankMail('Authentication-Results: mx;\n dkim=pass header.i=@evil.com\n', 'H <alerts@hdfcbank.net>', ['hdfcbank.net'], true)).toBe(false);
  });
});
