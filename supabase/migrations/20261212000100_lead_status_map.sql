-- Separate from the previous migration because Postgres can't use a new
-- enum value in the transaction that added it.
update leads set status = 'in_progress' where status = 'active';
