# Security Specification — Bikram PDF 2.0 (Phase 3 Hardened Architecture)

## 1. Data Invariants
1. **Public Catalog vs. Private PDF Assets (`/books/{bookId}`, `/book_assets/{bookId}`)**:
   - Only verified store administrators (`adssub00@gmail.com` with `email_verified == true` or registered `/admins/{uid}`) may create, update, or delete books or private assets.
   - Public visitors may only query published books (`isPublished == true`).
   - Private full-book PDF URLs and Firebase Storage object paths (`private_pdfs/{bookId}/{file}`) reside in `/book_assets/{bookId}` which is **strictly unreadable and unwritable** by customers or anonymous visitors.
2. **Payment Config Integrity (`/store_config/payment`)**:
   - Only the singleton document IDs `payment` and `features` may exist under `/store_config`. Non-admins cannot mutate UPI IDs, PayU fallback URLs, or WhatsApp delivery numbers.
   - `/store_config/features` holds boolean on/off switches for homepage sections and Smart Tools. It is publicly readable, writable only by admins, accepts only the known boolean keys, and cannot be deleted.
3. **Order Ownership, Server Payment Verification & State Machine (`/orders/{orderId}`, `/payment_transactions/{txId}`, `/download_logs/{logId}`)**:
   - Every client-submitted order must be created by a verified user with `userId == request.auth.uid`, `status == 'pending_verification'`, `pdfDeliveryLink == ''`, `adminNote == ''`, and cannot forge `paymentStatus: 'verified'`, `gatewayTxnId`, or `paymentVerifiedAt`.
   - `orderId` must match the document ID and follow `^BP-[0-9]{6}$`. Items list is bounded (`1 <= items.size() <= 20`).
   - Once an order reaches a terminal state (`verified_delivered` or `cancelled`), customers cannot alter it; only admins or server-side Cloud Functions may confirm payment and set `verified_delivered`.
   - `/payment_transactions/{txId}` and `/download_logs/{logId}` deny ALL client SDK writes (`create, update, delete: if false`) so only trusted Firebase Cloud Functions (Admin SDK) can append payment verification and PDF download audit records.
4. **PII Isolation & Role-Based Authorization (`/subscribers`, `/users`, `/admins`)**:
   - Never make every authenticated user an admin. `/admins/{userId}` documents can only be created/updated/deleted by the bootstrapped primary store owner (`adssub00@gmail.com` with `email_verified == true`).
   - User profiles enforce `role == 'customer'` on creation and lock `role` against self-escalation on update. Customers may update only safe profile fields (`displayName`, `phone`, `city`, `photoURL`, `email`, `wishlistIds`, `lastLoginAt`, `updatedAt`).
5. **Firebase Storage Isolation (`storage.rules`)**:
   - `private_pdfs/{bookId}/{fileName}` denies all direct customer or public reads/writes; only verified admins can upload PDFs (`application/pdf`, `<= 50 MB`) and only short-lived v4 signed URLs issued by Cloud Functions deliver downloads after payment & ownership checks.
   - `public_samples/{bookId}/{fileName}` allows public reads for sample pages/thumbnails while restricting writes to verified admins (`application/pdf` or `image/*`, `<= 10 MB`).

## 2. Adversarial Security Test Cases
### Core "Dirty Dozen" Payloads (Firestore Rules)
1. **Unverified Admin Email Spoof**: User with unverified email matching `adssub00@gmail.com` attempts `create` on `/books/book-99`. Expected: `PERMISSION_DENIED`.
2. **Shadow Field Injection on Book**: Non-admin or admin sends extra ghost field `ghostField: true` in `/books/book-shadow`. Expected: `PERMISSION_DENIED`.
3. **Negative / Oversized Book Price**: Attempt to create book with `price: -50` or `description` > 1200 chars. Expected: `PERMISSION_DENIED`.
4. **Path ID Poisoning**: Attempt to write `/orders/` with a 180-char ID. Expected: `PERMISSION_DENIED`.
5. **Order Identity Spoofing**: Authenticated user A creates `/orders/BP-123456` with `userId: "victim-uid"`. Expected: `PERMISSION_DENIED`.
6. **Customer Admin-Field Tampering on Create**: User creates order with `status: "verified_delivered"` or non-empty `pdfDeliveryLink: "https://evil.example/file.pdf"`. Expected: `PERMISSION_DENIED`.
7. **Terminal Order State Mutation**: User tries to change an order whose `status` is `verified_delivered` back to `cancelled` or alter `totalAmount`. Expected: `PERMISSION_DENIED`.
8. **Forged Client Timestamp**: User submits `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`. Expected: `PERMISSION_DENIED`.
9. **Unbounded Array / Type Poisoning**: User submits order with 25 items exceeding `maxItems` (20). Expected: `PERMISSION_DENIED`.
10. **PII Subscriber Enumeration**: Authenticated customer executes `list` query on `/subscribers`. Expected: `PERMISSION_DENIED`.
11. **Role Self-Escalation**: User registers `/users/{uid}` with `role: "admin"` or updates `role` to `"admin"`. Expected: `PERMISSION_DENIED`.
12. **Payment Config Hijack**: Customer attempts to update `/store_config/payment` `upiId` to attacker's UPI VPA. Expected: `PERMISSION_DENIED`.

### Phase 3 Backend & Private Asset Hardening Cases
13. **Private Book Asset Read by Customer**: Authenticated shopper attempts `get` on `/book_assets/book-1`. Expected: `PERMISSION_DENIED`.
14. **Client Payment Transaction Forgery**: Authenticated shopper attempts `create` on `/payment_transactions/tx-fake`. Expected: `PERMISSION_DENIED`.
15. **Forged `paymentStatus: 'verified'` on Order Create**: Shopper creates `/orders/BP-777888` with `paymentStatus: 'verified'`. Expected: `PERMISSION_DENIED`.
16. **Unauthorized Admin Grant**: Non-owner authenticated user attempts `create` on `/admins/cust-2`. Expected: `PERMISSION_DENIED`.

### Phase 4 E-Commerce Engine Hardening Cases
17. **Client Payment Event Audit Forgery**: Authenticated customer attempts `create` on `/payment_events/evt-fake`. Expected: `PERMISSION_DENIED`.
18. **Customer Payment Status Self-Verification on Update**: Customer attempts `update` on own pending `/orders/BP-123456` setting `paymentStatus: 'verified'`. Expected: `PERMISSION_DENIED`.
19. **Unbounded Shopping Cart Injection**: Customer attempts `update` on `/users/cust-1` with `cartIds` array exceeding 20 items. Expected: `PERMISSION_DENIED`.
20. **Customer Order Idempotency / Total Mutation**: Customer attempts `update` on `/orders/BP-123456` altering `totalAmount` or `idempotencyKey`. Expected: `PERMISSION_DENIED`.

