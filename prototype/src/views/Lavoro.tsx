import { Icon } from '../components/Icon';
import { ObjectDetail } from '../components/ObjectDetail';
import { EmptyState, PageHeader, StateView, StatusBadge } from '../components/ui';
import { inbox } from '../data/fixtures';
import { PriorityBadge, SpaceChip, SpaceMark } from '../components/Space';
import { dueLabel, myMemberships, myTasks, person, scopeName, taskPriority } from '../data/selectors';
import { useApp } from '../state/app';
import { href } from '../state/router';

export function Lavoro({ id }: { id?: string }) {
  if (id) return <ObjectDetail id={id} from="lavoro" />;
  return <LavoroList />;
}

function LavoroList() {
  const app = useApp();
  const tasks = myTasks(app.persona, app.objects);
  const open = tasks.filter((t) => app.taskStatus(t.objectId) !== 'fatto');
  const closed = tasks.filter((t) => app.taskStatus(t.objectId) === 'fatto');
  const approvals = inbox.filter((i) => i.recipientId === app.persona && i.kind === 'richiesta' && !app.done.has(i.objectId) && app.objects.has(i.objectId));
  const groups = myMemberships(app.persona).filter((m) => m.scope.type === 'group');

  return (
    <>
      <PageHeader title="Lavoro" subtitle="Le tue attività, le approvazioni e i gruppi in cui collabori." />
      <StateView
        label="le tue attività"
        isEmpty={tasks.length === 0 && approvals.length === 0}
        empty={
          <EmptyState
            title="Non hai ancora attività"
            action={<a className="btn btn-primary" href={href({ section: 'spazi' })}>Scopri gruppi e progetti</a>}
          >
            <p>Le attività arrivano quando ti unisci a un gruppo o a un progetto, oppure quando qualcuno te ne assegna una.</p>
          </EmptyState>
        }
      >
        {approvals.length > 0 && (
          <section aria-labelledby="appr-h" className="block">
            <h2 id="appr-h" className="h-section">Approvazioni da decidere <span className="count">{approvals.length}</span></h2>
            <ul className="task-list">
              {approvals.map((a) => (
                <li key={a.id} className="task has-lead">
                  <span className="lead" aria-hidden="true"><Icon name={`kind-${app.objects.get(a.objectId)!.kind}`} size={20} /></span>
                  <a href={href({ section: 'lavoro', id: a.objectId })} className="task-title stretched">{app.objects.get(a.objectId)!.title}</a>
                  <span className="task-meta"><SpaceChip id={app.objects.get(a.objectId)!.homeScope.id} /> <span>Richiesta da {person(a.fromId).name}</span></span>
                  <PriorityBadge p="urgente" />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="mine-h" className="block">
          <h2 id="mine-h" className="h-section">Assegnate a me <span className="count">{open.length}</span></h2>
          {open.length === 0 ? (
            <p className="muted">Nessuna attività aperta.</p>
          ) : (
            <ul className="task-list">
              {open.map((t) => (
                <li key={t.objectId} className="task has-lead">
                  <span className="lead" aria-hidden="true"><Icon name={`kind-${t.obj.kind}`} size={20} /></span>
                  <a href={href({ section: 'lavoro', id: t.objectId })} className="task-title stretched">{t.obj.title}</a>
                  <span className="task-meta"><SpaceChip id={t.obj.homeScope.id} /> {taskPriority(t.due) !== 'da_leggere' && <PriorityBadge p={taskPriority(t.due)} />} <span>{dueLabel(t.due)}</span></span>
                  <StatusBadge status={app.taskStatus(t.objectId)} />
                </li>
              ))}
            </ul>
          )}
          {closed.length > 0 && (
            <details className="disclosure">
              <summary>Completate ({closed.length})</summary>
              <ul className="task-list">
                {closed.map((t) => (
                  <li key={t.objectId} className="task">
                    <a href={href({ section: 'lavoro', id: t.objectId })} className="task-title stretched">{t.obj.title}</a>
                    <StatusBadge status="fatto" />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        {groups.length > 0 && (
          <section aria-labelledby="grp-h" className="block">
            <h2 id="grp-h" className="h-section">Gruppi e progetti</h2>
            <ul className="chips">
              {groups.map((g) => (
                <li key={g.scope.id}><a className="chip" href={href({ section: 'spazi', id: g.scope.id })}><SpaceMark id={g.scope.id} size="sm" /> {scopeName(g.scope)}</a></li>
              ))}
            </ul>
          </section>
        )}
      </StateView>
    </>
  );
}
