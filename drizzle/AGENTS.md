# Database rules

- Provision the initial restaurant tablet through the license mode transition trigger, never on page load; why: creation stays atomic and existing or intentionally deleted tablets are preserved.
- The Cassa customer reference counter lives on the venue row with its business day (cash_business_day, 05:00 Europe/Rome cutoff) and is assigned only by the cash_tabs insert trigger; read the preview through cash_next_customer_number_v and reset through cash_reset_customer_number_v; why: customer_number repeats across days, so it is never unique and never derived from MAX.
