# Drive folder -> Bookstore draft (free, one-time setup, about 15 minutes)

Result: drop a PDF into one Drive folder. Within 5 minutes it appears in
Admin -> Books & Catalogue as an UNPUBLISHED draft. You check it and press Publish.

## File names
- `SSC CGL Maths Notes | 49 | 120p.pdf`  -> paid Rs 49, 120 pages
- `BSF RO RM Papers | free.pdf`          -> free
- `Banking Awareness | Banking | 80p.pdf` -> category Banking & CSP
- `Any Name.pdf`                          -> free draft, 50 pages (edit in Admin)
Categories: Govt Exams, Banking & CSP, Online Services, Computer & Tech.

## Step 1 - Drive folder
1. In Google Drive make a folder, e.g. "Bikram Store PDFs".
2. Open it. Copy the ID from the address bar (the text after `/folders/`).

## Step 2 - Service account key (lets the script write to Firestore)
1. Open console.cloud.google.com and choose the SAME project whose Firestore
   holds your books (the app config uses `gen-lang-client-0841751546`).
2. IAM & Admin -> Service Accounts -> Create service account, name `drive-sync`.
3. Give it the role **Cloud Datastore User**. Finish.
4. Open it -> Keys -> Add key -> Create new key -> JSON. A file downloads.
   Keep it private. Never upload it to GitHub or send it in a chat.
   (If the project asks for billing for any step, stop. Do not click Upgrade.)

## Step 3 - Apps Script
1. Go to script.google.com -> New project. Name it "Bikram Drive Sync".
2. Delete the sample code, paste all of `Code.gs`.
3. Change `FOLDER_ID` to your folder ID. Check `PROJECT_ID` and `DATABASE_ID`.
4. Project Settings (gear) -> Script properties -> Add property:
   name `SERVICE_ACCOUNT_JSON`, value = the full text of the downloaded JSON file.
5. Press Run on `addNewPdfs`, accept the permission screens (Drive + external requests).
6. Triggers (clock icon) -> Add trigger -> function `addNewPdfs`, time-driven,
   every 5 minutes.

## Step 4 - Test
Put one small test PDF in the folder, run `addNewPdfs`, then open Admin and look
for the draft. Processed files move to the "Added" sub-folder.

## Notes
- Drafts are never public. Publish only PDFs you are allowed to share.
- Files over about 25 MB can show a Google "cannot scan for viruses" page on
  download. Compress big PDFs first (Smart Tools -> PDF Tools).
- Paid books: the link is saved only in the admin-only record, not on the
  public book page.

---
# Optional: Telegram -> Drive (send a PDF to your bot, it goes to the folder)

1. In Telegram open @BotFather -> /newbot -> copy the bot token.
2. Find your chat id: send any message to @userinfobot and copy the number.
3. In Apps Script, add a new file `Telegram.gs` and paste the `Telegram.gs` code.
4. Script properties: add `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ALLOWED_CHAT_ID`
   (your number) and `WEBHOOK_SECRET` (any long random text).
5. Deploy -> New deployment -> type Web app -> Execute as: Me, Who has access: Anyone
   -> Deploy. Allow the permissions. Copy the Web app URL (ends with /exec).
6. Paste that URL into `WEB_APP_URL` inside `setTelegramWebhook`, then Run
   `setTelegramWebhook` once. The log should say `"ok":true`.
7. Send a PDF to your bot with a caption like `SSC Notes | 49 | 120p`.
   The bot replies "Saved". Within 5 minutes it is a draft in Admin.

Limits: files up to 20 MB only. Only YOUR chat id is accepted. Never share the
bot token. If you change the script later, create a new deployment version.
