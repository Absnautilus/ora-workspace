import { useEffect, useState } from 'react';

export type Section = 'oggi' | 'inbox' | 'agenda' | 'lavoro' | 'spazi' | 'profilo';
export interface Route { section: Section; id?: string; tab?: string; }

const SECTIONS: Section[] = ['oggi', 'inbox', 'agenda', 'lavoro', 'spazi', 'profilo'];

export function parse(hash: string): Route {
  const [s, id, tab] = hash.replace(/^#\/?/, '').split('/');
  const section = (SECTIONS.includes(s as Section) ? s : 'oggi') as Section;
  return { section, id: id || undefined, tab: tab || undefined };
}

export const href = (r: Route) => `#/${r.section}${r.id ? `/${r.id}` : ''}${r.tab ? `/${r.tab}` : ''}`;

export function go(r: Route) {
  location.hash = href(r);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parse(location.hash));
  useEffect(() => {
    const on = () => setRoute(parse(location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
