-- Nuovo stato di membership: «invitato» (chi coordina ha invitato; la persona non ha ancora risposto).
-- In un file a parte: un valore di enum aggiunto non si può usare nella stessa transazione.
alter type public.membership_status add value if not exists 'invitato';
