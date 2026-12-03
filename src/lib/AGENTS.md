# Delivery catalog rules

- Deliveroo uses a venue-scoped, staff-only cash_delivery_products catalog, adapted to the shared product detail; why: delivery prices must remain independent from the public menu.
- Deliveroo payments use the existing atomic cash payment function with an explicit method and catalog check; why: platform settlement must not be recorded as cash or card.
