# Delivery catalog rules

- Delivery platforms (Deliveroo and Just Eat) share the venue-scoped, staff-only cash_delivery_products catalog partitioned by platform, adapted to the shared product detail; why: delivery prices and channels must remain independent from the public menu and from each other.
- Delivery payments use the atomic record_cash_payment function with an explicit method, platform check, and net-of-discount fee calculation; why: platform settlement must not be recorded as cash or card and Just Eat fees must never be discounted.
