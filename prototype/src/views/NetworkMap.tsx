import { useEffect, useMemo, useRef, useState } from 'react';
import { descendantsOf, joinOption } from '../auth/engine';
import { Icon } from '../components/Icon';
import { LevelPips, SpaceMark, SpaceTypeLabel } from '../components/Space';
import { PageHeader } from '../components/ui';
import { directory as dir } from '../data/fixtures';
import { group, myMemberships as myMembershipsList, JOIN_MODE, levelOf, membershipIn, org, ROLE_LABEL, ruleText, SPACE_LABEL, spaceKind, spaceName } from '../data/selectors';
import { useApp } from '../state/app';
import { href } from '../state/router';

/**
 * Mappa della rete: albero dinamico di territorio, circoli, gruppi e sottogruppi.
 * Nodi HTML (focus, lettori di schermo) sopra uno strato SVG con i collegamenti.
 * Alternativa testuale: l'elenco «Esplora la rete» nella pagina Spazi.
 */

interface MapNode { id: string; parent: string | null; link: 'territorio' | 'ospitato' | 'sottogruppo' | null; children: string[]; }

function buildTree(): Map<string, MapNode> {
  const nodes = new Map<string, MapNode>();
  const add = (id: string, parent: string | null, link: MapNode['link']) => {
    nodes.set(id, { id, parent, link, children: [] });
    if (parent) nodes.get(parent)!.children.push(id);
  };
  const walk = (orgId: string, parent: string | null) => {
    add(orgId, parent, parent ? 'territorio' : null);
    for (const o of dir.orgs.filter((x) => x.parentId === orgId)) walk(o.id, orgId);
    for (const g of dir.groups.filter((x) => x.hostOrgId === orgId && !x.parentGroupId)) {
      add(g.id, orgId, 'ospitato');
      for (const s of dir.groups.filter((x) => x.parentGroupId === g.id)) add(s.id, g.id, 'sottogruppo');
    }
  };
  for (const root of dir.orgs.filter((o) => !o.parentId)) walk(root.id, null);
  return nodes;
}

const NODE_W = 228;
const NODE_H = 48;
const COL = 268;
const ROW = 60;
const PAD = 16;

export function NetworkMap() {
  const app = useApp();
  // app.rev nelle dipendenze: nuovi sottogruppi e membership compaiono subito.
  const tree = useMemo(buildTree, [app.rev]);
  // All'apertura: espanso solo il percorso verso i miei spazi; gli altri rami mostrano «+N».
  const [collapsed, setCollapsed] = useState<Set<string>>(() => {
    const t = buildTree();
    const path = new Set<string>();
    for (const [id] of t) {
      if (!membershipIn(app.persona, id)) continue;
      for (let cur: string | null = t.get(id)!.parent; cur; cur = t.get(cur)?.parent ?? null) path.add(cur);
    }
    return new Set([...t.values()].filter((n) => n.children.length > 0 && !path.has(n.id)).map((n) => n.id));
  });
  const [showGroups, setShowGroups] = useState(true);
  const [showRules, setShowRules] = useState(false);
  const [mineOnly, setMineOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string>(() => {
    const ms = myMembershipsList(app.persona);
    return ms.find((m) => m.scope.type === 'org')?.scope.id ?? ms[0]?.scope.id ?? 'naz';
  });
  const wide = typeof window !== 'undefined' && window.innerWidth >= 760;
  const [zoom, setZoom] = useState(() => (window.innerWidth < 600 ? 0.8 : 1));
  const scroller = useRef<HTMLDivElement>(null);

  const isGroupNode = (id: string) => !!group(id);
  const mine = (id: string) => !!membershipIn(app.persona, id);
  // "Solo i miei": i miei spazi e i loro antenati, per non perdere il contesto.
  const keepMine = useMemo(() => {
    const keep = new Set<string>();
    for (const [id] of tree) {
      if (!mine(id)) continue;
      for (let cur: string | null = id; cur; cur = tree.get(cur)?.parent ?? null) keep.add(cur);
    }
    return keep;
  }, [tree, app.persona, app.rev]);

  // Layout "a pettine": profondità sull'asse x, foglie in ordine sull'asse y, genitori centrati.
  const layout = useMemo(() => {
    const pos = new Map<string, { x: number; y: number; depth: number }>();
    let row = 0;
    const visible = (id: string) => (showGroups || !isGroupNode(id)) && (!mineOnly || keepMine.has(id));
    const place = (id: string, depth: number): number => {
      const n = tree.get(id)!;
      const kids = collapsed.has(id) ? [] : n.children.filter(visible);
      let y: number;
      if (kids.length === 0) { y = row * ROW; row++; } else {
        const ys = kids.map((k) => place(k, depth + 1));
        y = (ys[0] + ys[ys.length - 1]) / 2;
      }
      pos.set(id, { x: depth * COL, y, depth });
      return y;
    };
    for (const [id, n] of tree) if (!n.parent && visible(id)) place(id, 0);
    let maxX = 0, maxY = 0;
    for (const p of pos.values()) { maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
    return { pos, w: maxX + NODE_W + PAD * 2, h: maxY + NODE_H + PAD * 2 };
  }, [tree, collapsed, showGroups, mineOnly, keepMine]);

  const needle = query.trim().toLowerCase();
  const matches = needle ? [...layout.pos.keys()].filter((id) => spaceName(id).toLowerCase().includes(needle)) : [];
  const hiddenMatch = needle && matches.length === 0 && [...tree.keys()].some((id) => spaceName(id).toLowerCase().includes(needle));

  // Porta in vista il primo risultato della ricerca.
  useEffect(() => {
    if (!matches[0]) return;
    const p = layout.pos.get(matches[0])!;
    scroller.current?.scrollTo({ left: Math.max(0, (p.x + PAD) * zoom - 40), top: Math.max(0, (p.y + PAD) * zoom - 80), behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needle]);

  // All'apertura porta in vista lo spazio selezionato.
  useEffect(() => {
    const p = layout.pos.get(selected);
    const el = scroller.current;
    if (!p || !el) return;
    el.scrollTo({ left: Math.max(0, (p.x + PAD) * zoom - el.clientWidth / 2 + (NODE_W * zoom) / 2), top: Math.max(0, (p.y + PAD) * zoom - el.clientHeight / 2) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = (id: string) => setCollapsed((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const expandAll = () => setCollapsed(new Set());
  const collapseTo = (depth: number) => setCollapsed(new Set([...layout.pos.entries()].filter(([id, p]) => p.depth >= depth && tree.get(id)!.children.length > 0).map(([id]) => id)));

  const anchor = (id: string, side: 'in' | 'out') => {
    const p = layout.pos.get(id)!;
    return { x: p.x + PAD + (side === 'out' ? NODE_W : 0), y: p.y + PAD + NODE_H / 2 };
  };
  const edges = [...layout.pos.keys()].flatMap((id) => {
    const n = tree.get(id)!;
    if (!n.parent || !layout.pos.has(n.parent)) return [];
    const a = anchor(n.parent, 'out'), b = anchor(id, 'in');
    const mx = (a.x + b.x) / 2;
    return [{ id, kind: n.link!, d: `M${a.x},${a.y} C${mx},${a.y} ${mx},${b.y} ${b.x},${b.y}` }];
  });
  const ruleEdges = showRules ? dir.groups.flatMap((g) => g.policy.rules
    .filter((r) => layout.pos.has(r.from.id) && layout.pos.has(g.id) && tree.get(g.id)?.parent !== r.from.id)
    .map((r) => {
      const a = anchor(r.from.id, 'out'), b = anchor(g.id, 'out');
      const bend = Math.max(a.x, b.x) + 60 + Math.abs(a.y - b.y) * 0.08;
      return { id: `${r.id}`, effect: r.effect, d: `M${a.x},${a.y} C${bend},${a.y} ${bend},${b.y} ${b.x + 6},${b.y}` };
    })) : [];

  const sel = layout.pos.has(selected) ? selected : null;

  return (
    <>
      <PageHeader
        title="Mappa della rete"
        back={{ href: href({ section: 'spazi' }), label: 'Spazi' }}
        subtitle="Territorio, circoli, gruppi e sottogruppi in un unico schema. Si aggiorna con le tue partecipazioni."
      />
      <div className="map-toolbar" role="group" aria-label="Controlli della mappa">
        <div className="map-search">
          <label htmlFor="map-q" className="sr-only">Trova uno spazio nella mappa</label>
          <Icon name="search" size={18} />
          <input id="map-q" type="search" placeholder="Trova uno spazio…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <span className="map-zoom" role="group" aria-label="Zoom">
          <button className="btn btn-secondary btn-small icon-only" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.1).toFixed(2)))} aria-label="Riduci" disabled={zoom <= 0.5}><Icon name="minus" size={16} /></button>
          <span className="map-zoom-val" aria-live="polite">{Math.round(zoom * 100)}%</span>
          <button className="btn btn-secondary btn-small icon-only" onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)))} aria-label="Ingrandisci" disabled={zoom >= 1.5}><Icon name="plus" size={16} /></button>
          <button className="btn btn-ghost btn-small" onClick={() => {
            const w = scroller.current?.clientWidth ?? layout.w;
            setZoom(Math.max(0.5, Math.min(1, +(w / layout.w).toFixed(2))));
          }}>Adatta</button>
        </span>
        <details className="map-more" open={wide}>
          <summary>Filtri e vista <Icon name="chevronDown" size={16} /></summary>
          <div className="map-more-body">
        <label className="check filter-check"><input type="checkbox" checked={showGroups} onChange={(e) => setShowGroups(e.target.checked)} /><span>Gruppi e progetti</span></label>
        <label className="check filter-check"><input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} /><span>Solo i miei spazi</span></label>
        <label className="check filter-check"><input type="checkbox" checked={showRules} onChange={(e) => setShowRules(e.target.checked)} /><span>Regole di ingresso</span></label>
        <span className="map-depth">
          <button className="btn btn-ghost btn-small" onClick={expandAll}>Espandi tutto</button>
          <button className="btn btn-ghost btn-small" onClick={() => collapseTo(3)}>Fino al comunale</button>
        </span>
          </div>
        </details>
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {needle ? (matches.length ? `${matches.length} ${matches.length === 1 ? 'spazio trovato' : 'spazi trovati'}` : 'Nessuno spazio trovato nella mappa') : ''}
      </p>
      {hiddenMatch && <p className="hint map-hidden"><Icon name="info" size={16} /> Lo spazio cercato esiste ma è nascosto da un filtro o da un ramo chiuso. <button className="btn btn-ghost btn-small" onClick={() => { setShowGroups(true); setMineOnly(false); expandAll(); }}>Mostra tutto</button></p>}

      <div className="map-layout">
        <div className="map-scroller" ref={scroller} tabIndex={-1}>
          <div className="map-canvas" style={{ width: layout.w * zoom, height: layout.h * zoom }}>
            <div className="map-inner" style={{ width: layout.w, height: layout.h, transform: `scale(${zoom})` }}>
              <svg className="map-edges" width={layout.w} height={layout.h} aria-hidden="true">
                <defs>
                  <marker id="arr-auto" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" className="arr-auto" /></marker>
                  <marker id="arr-diretto" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" className="arr-diretto" /></marker>
                </defs>
                {edges.map((e) => <path key={e.id} d={e.d} className={`edge edge-${e.kind} ${needle && !matches.includes(e.id) ? 'is-dim' : ''}`} />)}
                {ruleEdges.map((e) => <path key={e.id} d={e.d} className={`rule-edge rule-${e.effect}`} markerEnd={`url(#arr-${e.effect === 'automatico' ? 'auto' : 'diretto'})`} />)}
              </svg>
              <ul className="map-nodes" aria-label="Spazi della rete, in ordine gerarchico">
                {[...layout.pos.entries()].map(([id, p]) => {
                  const n = tree.get(id)!;
                  const m = membershipIn(app.persona, id);
                  const kind = spaceKind(id);
                  const hasKids = n.children.length > 0;
                  const isCollapsed = collapsed.has(id);
                  const lvl = levelOf(id);
                  const dim = needle && !matches.includes(id);
                  return (
                    <li key={id} className={`map-node mn-${kind === 'circolo' || kind === 'gruppo' || kind === 'progetto' ? kind : 'territorio'} ${m ? 'is-mine' : ''} ${sel === id ? 'is-selected' : ''} ${dim ? 'is-dim' : ''} ${matches.includes(id) ? 'is-match' : ''}`}
                      style={{ left: p.x + PAD, top: p.y + PAD, width: NODE_W, height: NODE_H }}>
                      <button className="map-node-main" aria-pressed={sel === id} onClick={() => setSelected(id)}>
                        <SpaceMark id={id} size="sm" />
                        <span className="map-node-text">
                          <span className="map-node-name">{spaceName(id)}</span>
                          <span className="map-node-meta">
                            {group(id)?.parentGroupId ? 'Sottogruppo' : SPACE_LABEL[kind]}
                            {m && <> · {m.derived ? 'automatico' : m.role === 'coordinatore' ? 'coordini' : 'ne fai parte'}</>}
                          </span>
                          <span className="sr-only">{lvl ? `, livello ${lvl} di 5` : ''}{hasKids ? `, ${n.children.length} sotto` : ''}</span>
                        </span>
                      </button>
                      {m && <span className="map-mine" aria-hidden="true"><Icon name="check" size={12} /></span>}
                      {hasKids && (
                        <button className="map-toggle" aria-expanded={!isCollapsed} onClick={() => toggle(id)}>
                          <span aria-hidden="true">{isCollapsed ? `+${n.children.length}` : '−'}</span>
                          <span className="sr-only">{isCollapsed ? 'Espandi' : 'Comprimi'} {spaceName(id)}</span>
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
        {sel && <NodeDetail id={sel} />}
      </div>
      <Legend rules={showRules} />
    </>
  );
}

function NodeDetail({ id }: { id: string }) {
  const app = useApp();
  const o = org(id);
  const g = group(id);
  const m = membershipIn(app.persona, id);
  const opt = g ? joinOption(dir, app.persona, id) : null;
  const subOrgs = o ? descendantsOf(dir, id).length : 0;
  const groupsHere = o ? dir.groups.filter((x) => x.hostOrgId === id).length : 0;
  return (
    <aside className="map-detail aside-card" aria-labelledby="md-h">
      <div className="map-detail-head">
        <SpaceMark id={id} size="md" />
        <div>
          <h2 id="md-h" className="h-small">{spaceName(id)}</h2>
          <span className="map-detail-tags"><SpaceTypeLabel id={id} /><LevelPips id={id} /></span>
        </div>
      </div>
      <dl className="map-facts">
        {o && <div><dt>Persone iscritte</dt><dd>{o.members}</dd></div>}
        {o && subOrgs > 0 && <div><dt>Spazi sotto</dt><dd>{subOrgs}</dd></div>}
        {o && groupsHere > 0 && <div><dt>Gruppi ospitati</dt><dd>{groupsHere}</dd></div>}
        {g && <div><dt>Ospitato da</dt><dd>{spaceName(g.parentGroupId ?? g.hostOrgId)}</dd></div>}
        {g && <div><dt>Persone</dt><dd>{g.members}</dd></div>}
        {g && <div><dt>Come si entra</dt><dd>{JOIN_MODE[g.policy.mode].label}</dd></div>}
        <div><dt>Tu</dt><dd>{m ? <>{ROLE_LABEL[m.role]}{m.derived && <> · automatico tramite {spaceName(m.derived.sourceId)}</>}</> : opt?.kind === 'entra' ? 'Puoi entrare con un tocco' : opt?.kind === 'richiedi' ? 'Puoi chiedere di entrare' : opt?.kind === 'invito' ? 'Solo su invito' : opt?.kind === 'in_attesa' ? 'Richiesta in attesa' : opt?.kind === 'sospeso' ? 'Partecipazione sospesa' : 'Non ne fai parte'}</dd></div>
      </dl>
      {g && g.policy.rules.length > 0 && (
        <ul className="rule-list compact">
          {g.policy.rules.map((r) => <li key={r.id} className="rule-row"><SpaceMark id={r.from.id} size="sm" /><span className="rule-text"><span>{ruleText(r).who}</span><span className={`effect-badge effect-${r.effect}`}><Icon name={r.effect === 'automatico' ? 'auto' : 'direct'} size={12} />{ruleText(r).effect}</span></span></li>)}
        </ul>
      )}
      <a className="btn btn-primary btn-small" href={href({ section: 'spazi', id })}>Apri lo spazio <Icon name="chevron" size={16} /></a>
    </aside>
  );
}

function Legend({ rules }: { rules: boolean }) {
  return (
    <div className="map-legend" aria-label="Legenda">
      <span><svg width="36" height="10" aria-hidden="true"><path d="M0,5 H36" className="edge edge-territorio" /></svg> Livello territoriale</span>
      <span><svg width="36" height="10" aria-hidden="true"><path d="M0,5 H36" className="edge edge-ospitato" /></svg> Gruppo ospitato</span>
      <span><svg width="36" height="10" aria-hidden="true"><path d="M0,5 H36" className="edge edge-sottogruppo" /></svg> Sottogruppo</span>
      {rules && <span><svg width="36" height="10" aria-hidden="true"><path d="M0,5 H36" className="rule-edge rule-automatico" /></svg> Ingresso automatico</span>}
      {rules && <span><svg width="36" height="10" aria-hidden="true"><path d="M0,5 H36" className="rule-edge rule-diretto" /></svg> Ingresso con un tocco</span>}
      <span><span className="legend-mine" aria-hidden="true"><Icon name="check" size={12} /></span> Ne fai parte</span>
      <a href={href({ section: 'spazi' })} className="map-alt">Vista a elenco</a>
    </div>
  );
}
