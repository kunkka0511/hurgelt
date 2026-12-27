-- Хүргэгч бэлэн мөнгөө оффист тушаасан цаг. Зөвхөн админ бичнэ (orders-ийн RLS-ээр).
alter table public.orders add column if not exists cash_handed_at timestamptz;
notify pgrst, 'reload schema';
