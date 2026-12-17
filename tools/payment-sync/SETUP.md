# Automatic UPI payment check (free, no gateway, no KYC)

What it does: every 5 minutes it reads your bank's "money received" emails in Gmail
and matches them with waiting UPI orders (same UTR + same amount). A match marks the
payment verified. A one-book order is also delivered with that book's Drive link.
Anything unclear stays in Admin -> Orders for you to check by hand, exactly like today.

## Before you start
1. Your bank must send you an **email alert for every UPI credit** (net banking -> alerts).
   Send yourself a test payment of Rs 1 and see the email. It must show the amount and a
   12-digit UTR / UPI Ref number.
2. Use the SAME Gmail account where those alerts arrive.
3. Customers must type their 12-digit UTR at checkout (the store already asks for it).

## Setup (about 15 minutes, once)
1. Use the same Google Cloud service account key you made for the Drive sync.
   (If you have not made one, follow Step 2 of tools/drive-sync/SETUP.md first.)
2. script.google.com -> New project "Bikram Payment Check". Paste all of `Code.gs`.
3. Change `BANK_DOMAINS` to your bank's sender domain. Open one alert email ->
   Show original -> look at the "From" line. Examples: `hdfcbank.net`, `sbi.co.in`,
   `icicibank.com`, `axisbank.com`. Check `PROJECT_ID` and `DATABASE_ID` too.
4. Project Settings -> Script properties -> add `SERVICE_ACCOUNT_JSON` = full key file text.
5. Run `checkPayments` once, accept the permission screens (Gmail, external requests).
6. Triggers (clock) -> Add trigger -> `checkPayments`, time-driven, every 5 minutes.

## Test
1. Open your store as a customer, pick a Rs 10-20 book, choose UPI, pay, type the UTR.
2. Wait 5 minutes, or run `checkPayments`. Press Executions to read the log.
3. The order should show "verified" in the customer's library and in Admin -> Orders.

## Safety rules built in
- Only emails from your bank's domain with a passing DKIM check are trusted.
  If DKIM fails, nothing is verified. Do not switch `REQUIRE_DKIM` off on a live store.
- One UTR can verify one order only.
- The amount must match exactly. Wrong amount or a typo in the UTR is left for you.
- Debit alerts and mixed alerts are ignored.
- If your bank does not put a 12-digit UTR in the email, this method cannot work for
  that bank. Tell us the email format (hide your account number) and we will adjust it.

## Limits
- Verifying is delayed by up to 5 minutes.
- Orders with several books: payment is verified, but you still paste one folder link.
- Gmail inbox only. Bank SMS is not read.
