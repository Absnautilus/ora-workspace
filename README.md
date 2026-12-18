# ORA! Workspace

Workspace federato per organizzazione e collaborazione interna. Progetto sperimentale, non prodotto ufficiale né pronto alla produzione.

## Visione
Un unico account, molteplici appartenenze territoriali e funzionali. Un ambiente personale aggrega attività, comunicazioni e agenda, mentre gli spazi organizzativi mantengono autonomia e autorizzazioni granulari. La semplicità d'uso è prioritaria.

## Funzionalità previste
- Home personale orientata alle priorità.
- Inbox con chat, menzioni, richieste e aggiornamenti.
- Agenda federata con filtri territoriali e di gruppo.
- Lavoro: progetti, task, approvazioni, richieste intergruppo, documenti e media.
- Spazi: organizzazioni nazionali, regionali, provinciali, comunali e circoli; gruppi tematici, onboarding, analytics aggregate.
- Ricerca globale autorizzata, preferiti, registro decisioni e notifiche selettive.

## Condivisione
Un contenuto può essere condiviso contemporaneamente con più organizzazioni, gruppi e singole persone. Diritti distinti per destinatario (lettura, commento, modifica, gestione), inclusione dei discendenti facoltativa, accesso negato per default. Un unico oggetto appare in più contesti senza duplicazione.

## Tecnologia proposta
React, TypeScript, Vite; eventuale Supabase per backend e autorizzazioni RLS; Vercel per hosting. PWA mobile-first. WCAG 2.2 AA come obiettivo, da verificare con test automatici e manuali.

## Stato
Repository iniziale: specifiche progettuali, non ancora applicazione funzionante. I precedenti mockup HTML devono essere importati prima di una review del prodotto esistente. Usare esclusivamente dati fittizi.

## Revisione indipendente
Leggere [CLAUDE.md](CLAUDE.md) prima di intervenire. Claude deve elaborare una propria proposta UX/UI, ridurre frizione e fatica e motivare le modifiche, preservando i requisiti funzionali e di accessibilità. Nessun deploy senza approvazione.

## Proposta di revisione (branch `claude/proposta-redesign`)

Audit, proposta, architettura, validazione e roadmap in [`docs/`](docs/README.md). Variante navigabile in [`app/`](app/README.md). Schema database proposto (non applicato) e test delle policy in [`supabase/proposal/`](supabase/proposal). Il prototipo originale in `prototype/` è invariato.
