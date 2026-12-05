import { directory as dir } from '../data/fixtures';
import type { Membership } from '../auth/types';
import { group, person, relative, ROLE_LABEL, spaceName, SPACE_LABEL, spaceKind } from '../data/selectors';
import { useApp } from '../state/app';
import { href } from '../state/router';
import { Icon } from './Icon';
import { SpaceChip, SpaceMark } from './Space';
import { Avatar, PersonName } from './ui';

/** Accetta / Rifiuta, uguali ovunque compaia l'invito (Inbox, pagina del gruppo). */
function useRespond(m: Membership) {
  const app = useApp();
  const name = spaceName(m.scope.id);
  const snapshot = { ...m };
  return {
    accept: () => {
      app.respondInvite(m.scope.id, true);
      app.notify(`Ora fai parte di ${name}.`, () => app.restoreMembership(snapshot));
    },
    decline: () => {
      app.respondInvite(m.scope.id, false);
      app.notify(`Invito a ${name} rifiutato. Chi ti ha invitato vede solo che non è più aperto.`, () => app.restoreMembership(snapshot));
    },
  };
}

const roleNoun = (m: Membership) => (m.role === 'collaboratore' ? 'collaboratore/trice' : ROLE_LABEL[m.role].toLowerCase());
const defaultNote = (m: Membership) => `Ti invita a unirti come ${roleNoun(m)}.`;

/** Riga nell'Inbox: stessa forma delle altre righe, con le due azioni a portata di mano. */
export function InviteRow({ m }: { m: Membership }) {
  const { accept, decline } = useRespond(m);
  const inv = m.invite!;
  const g = group(m.scope.id);
  return (
    <li className="thread invite-row">
      <div className="thread-link invite-main">
        <Avatar id={inv.by} />
        <span className="thread-main">
          <span className="thread-top">
            <span className="thread-title">Invito in <a href={href({ section: 'spazi', id: m.scope.id })}>{spaceName(m.scope.id)}</a></span>
            <time className="thread-time" dateTime={inv.at}>{relative(inv.at)}</time>
          </span>
          <span className="thread-kind">
            <SpaceChip id={m.scope.id} />
            <span>Invito · {SPACE_LABEL[spaceKind(m.scope.id)]}{g ? ` · ${g.members} persone` : ''}</span>
          </span>
          <span className="thread-text"><strong><PersonName id={inv.by} />:</strong> {inv.note ?? defaultNote(m)}</span>
        </span>
      </div>
      <div className="invite-actions">
        <button className="btn btn-primary btn-small" onClick={accept}><Icon name="check" size={16} /> Accetta<span className="sr-only"> l’invito in {spaceName(m.scope.id)}</span></button>
        <button className="btn btn-secondary btn-small" onClick={decline}>Rifiuta<span className="sr-only"> l’invito in {spaceName(m.scope.id)}</span></button>
      </div>
    </li>
  );
}

/** Nella pagina del gruppo, al posto di «Chiedi di partecipare». */
export function InviteNotice({ groupId }: { groupId: string }) {
  const app = useApp();
  const m = dir.memberships.find((x) => x.personId === app.persona && x.scope.id === groupId && x.status === 'invitato');
  const { accept, decline } = useRespond(m ?? ({ personId: '', scope: { type: 'group', id: groupId }, role: 'collaboratore', status: 'invitato' } as Membership));
  if (!m?.invite) return null;
  return (
    <div className="notice notice-join invite-notice">
      <SpaceMark id={groupId} />
      <div>
        <p className="notice-title"><PersonName id={m.invite.by} /> ti ha invitato/a in questo gruppo</p>
        {m.invite.note && <blockquote className="invite-note">{m.invite.note}</blockquote>}
        <p className="hint">Entreresti come {roleNoun(m)}. Puoi uscire quando vuoi.</p>
        <div className="row-actions">
          <button className="btn btn-accent" onClick={accept}><Icon name="join" size={18} /> Accetta l’invito</button>
          <button className="btn btn-secondary" onClick={decline}>Rifiuta</button>
        </div>
      </div>
    </div>
  );
}

export const inviterName = (m: Membership) => (m.invite ? person(m.invite.by).name : '');
