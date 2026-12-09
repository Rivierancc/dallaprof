# Delivery catalog rules

- Section favicon, Apple icon and manifest share section-icons; PNG composition is pure JS and reads only the venue's public logo, so home shortcuts stay page-specific without native Worker dependencies or cross-venue logos.

- Delivery platforms (Deliveroo and Just Eat) share the venue-scoped, staff-only cash_delivery_products catalog partitioned by platform, adapted to the shared product detail; why: delivery prices and channels must remain independent from the public menu and from each other.
- Delivery payments use the atomic record_cash_payment function with an explicit method, platform check, and net-of-discount fee calculation; why: platform settlement must not be recorded as cash or card and Just Eat fees must never be discounted.
- Each Cassa payment and each closed Sala table stores its fiscal receipt outcome (cash-fiscal-status.ts); the sold history shows a closed table as one entry (orders + coperto) unless one of its orders has a void; a status never goes back from emitted, and later emission from the sold history uses the same emitFiscalReceiptSafe path; why: an unfiscalised payment must stay recoverable without ever emitting two receipts.
- A settled sale's method is corrected only through changeCashPaymentMethod with the targets from changeableCashMethods (cash-payment-method.ts), which never touches amounts and refuses sales with a void; why: a typing fix must move the takings between totals without altering money or a refunded receipt.
