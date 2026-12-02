-- Einmal im Supabase-Dashboard unter „SQL Editor“ ausführen.
-- Eine Zeile (id = 'plan') hält den ganzen Wochenplan als JSON, dazu die Fassung davor für „Rückgängig“.

create table if not exists public.essenplan (
  id        text primary key,
  daten     jsonb not null,
  vorher    jsonb,
  geaendert timestamptz not null default now()
);

alter table public.essenplan enable row level security;

-- Lesen darf jeder mit dem Link. Schreiben gibt es absichtlich nicht:
-- das macht nur die Edge Function „essenplan“ (mit service_role, nach Prüfung des Zugangscodes).
drop policy if exists "essenplan lesen" on public.essenplan;
create policy "essenplan lesen" on public.essenplan for select to anon, authenticated using (true);

-- Neue Supabase-Projekte vergeben keine Tabellenrechte mehr automatisch
grant select on public.essenplan to anon, authenticated;
grant select, insert, update on public.essenplan to service_role;

-- Live-Aktualisierung bei beiden Handys/Rechnern
do $$
begin
  alter publication supabase_realtime add table public.essenplan;
exception when duplicate_object then null;
end $$;
