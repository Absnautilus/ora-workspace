-- Nuovo tipo di contenuto: collegamento esterno (cartella, social, videochiamata…).
-- In un file a parte: un valore di enum aggiunto non si può usare nella stessa transazione.
alter type public.object_kind add value if not exists 'collegamento';
