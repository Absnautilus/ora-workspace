import type { Access, ItemKind, Role, SpaceKind, TaskStatus, TerritoryLevel } from '../data/types'
import type { IconName } from './Icon'

export const KIND: Record<ItemKind, { label: string; icon: IconName; hint: string }> = {
  avviso: { label: 'Avviso', icon: 'avviso', hint: 'Un\'informazione da far sapere' },
  evento: { label: 'Evento', icon: 'evento', hint: 'Riunione, assemblea, banchetto: con data e luogo' },
  attivita: { label: 'Attività', icon: 'attivita', hint: 'Qualcosa da fare, con chi e per quando' },
  richiesta: { label: 'Richiesta', icon: 'richiesta', hint: 'Un\'approvazione o un aiuto da un\'altra struttura' },
  documento: { label: 'Documento', icon: 'documento', hint: 'Un file o un testo di riferimento' },
  decisione: { label: 'Decisione', icon: 'decisione', hint: 'Una scelta presa, da registrare' },
}

export const SPACE_KIND: Record<SpaceKind, string> = { territorio: 'Territorio', gruppo: 'Gruppo di lavoro', progetto: 'Progetto' }
export const LEVEL: Record<TerritoryLevel, string> = {
  nazionale: 'Nazionale',
  regionale: 'Regionale',
  provinciale: 'Provinciale',
  comunale: 'Comunale',
  circolo: 'Circolo',
}
export const ROLE: Record<Role, string> = {
  iscritto: 'Iscritto',
  collaboratore: 'Collaboratore',
  coordinatore: 'Coordinatore',
  amministratore: 'Amministratore',
}
export const ACCESS: Record<Access, { label: string; hint: string }> = {
  vede: { label: 'Può vedere', hint: 'Legge il contenuto e gli allegati' },
  commenta: { label: 'Può commentare', hint: 'Vede e partecipa alla conversazione' },
  modifica: { label: 'Può modificare', hint: 'Commenta e modifica testo, date e allegati' },
  gestisce: { label: 'Gestisce', hint: 'Modifica e decide chi può accedere' },
}
export const TASK_STATUS: Record<TaskStatus, string> = {
  da_fare: 'Da fare',
  in_corso: 'In corso',
  in_revisione: 'In revisione',
  fatto: 'Fatto',
}
