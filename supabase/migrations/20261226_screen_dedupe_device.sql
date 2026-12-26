-- Screen history: the same site in the same quarter hour on two browsers is two different entries (each browser has its own code).
-- Before, the second browser's minutes were dropped as a repeat. The table was empty when this ran.
create unique index if not exists screen_activity_dedupe_device on public.screen_activity (kid, coalesce(device_id, 0), kind, ts, coalesce(url, ''), coalesce(domain, ''));
drop index if exists public.screen_activity_dedupe;
