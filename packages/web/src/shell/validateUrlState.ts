import { listenerSurface, resourceSurface } from '@dependency-explorer/data'
import { EDGE_LIST_SEP, edgeKey, type UrlState } from '../hooks/useUrlState'
import { areaById, fileIndex, flagRegistry, map, resourceIds } from './dataIndexes'
import { panelIds } from '../components/flows/machineFacts'
import { LISTENER_EVENTS, LISTENER_GRADES, LISTENER_KINDS } from '../components/resources/listenerView'
import { MONOLITH } from '../diagram/layouts/ids'
import { SORTS } from '../components/resources/ResourcesIndex'

export function validateUrlState(st: UrlState): UrlState {
  const serviceNames = new Set(map.services.map(s => s.name))
  const next = { ...st }
  let notFound: UrlState['notFound'] = null
  if (next.s && !serviceNames.has(next.s)) {
    notFound = { param: 's', value: next.s }
    next.s = null
  }
  if (next.area && !areaById.has(next.area)) {
    notFound = notFound ?? { param: 'area', value: next.area }
    next.area = null
  }
  if (next.term && !areaById.get(next.area ?? '')?.glossary.some(g => g.term === next.term)) {
    notFound = notFound ?? { param: 'term', value: next.term }
    next.term = null
  }
  if (next.flow && !map.flows.some(f => f.id === next.flow)) {
    notFound = notFound ?? { param: 'flow', value: next.flow }
    next.flow = null
  }
  const openFlow = next.flow ? map.flows.find(f => f.id === next.flow) : undefined
  if (!openFlow) {
    next.unit = null
    next.chapter = null
  } else {
    const ids = panelIds(openFlow)
    if (next.unit && !ids.has(next.unit)) {
      next.unit = null
    }
    if (next.chapter && next.chapter > openFlow.chapters.length) {
      next.chapter = null
    }
  }
  if (next.resource && !resourceIds.has(next.resource)) {
    notFound = notFound ?? { param: 'resource', value: next.resource }
    next.resource = null
  }
  if (next.listener && !listenerSurface.listeners.some(l => l.id === next.listener && l.table === next.resource)) {
    next.listener = null
  }
  if (next.lev && !LISTENER_EVENTS.some(e => e === next.lev)) {
    next.lev = null
  }
  if (next.lkind && !LISTENER_KINDS.some(k => k === next.lkind)) {
    next.lkind = null
  }
  if (next.lgrade && !LISTENER_GRADES.includes(next.lgrade)) {
    next.lgrade = null
  }
  if (next.rkind && !resourceSurface.resources.some(r => r.kind === next.rkind)) {
    next.rkind = null
  }
  if (next.rowner && !resourceSurface.resources.some(r => r.owner === next.rowner)) {
    next.rowner = null
  }
  if (next.rsort && !SORTS.some(s => s === next.rsort)) {
    next.rsort = null
  }
  if (next.team && !(map.teams ?? []).some(t => t.id === next.team)) {
    next.team = null
  }
  if (next.flows && !serviceNames.has(next.flows)) {
    next.flows = null
  }
  if (next.flag && !flagRegistry.has(next.flag)) {
    next.flag = null
  }
  if (next.file && !fileIndex.has(next.file)) {
    next.file = null
  }
  if (next.drawer && !serviceNames.has(next.drawer)) {
    next.drawer = null
  }
  if (next.edge) {
    const known = new Set(map.connections.map(c => edgeKey(c.from, c.to, c.protocol)))
    if (!next.edge.split(EDGE_LIST_SEP).every(k => known.has(k))) {
      next.edge = null
    }
  }
  if (next.ep) {
    const drawerSvc = next.drawer ? map.services.find(s => s.name === next.drawer) : null
    if (!drawerSvc?.endpoints.some(e => e.id === next.ep)) {
      next.ep = null
    }
  }
  if (next.blast && !serviceNames.has(next.blast) && !resourceIds.has(next.blast)) {
    notFound = notFound ?? { param: 'blast', value: next.blast }
    next.blast = null
  }
  if (next.a && !serviceNames.has(next.a)) {
    notFound = notFound ?? { param: 'a', value: next.a }
    next.a = null
  }
  if (next.b && (!serviceNames.has(next.b) || next.b === next.a)) {
    notFound = notFound ?? { param: 'b', value: next.b }
    next.b = null
  }
  if (next.page === 'microservices' && next.s === MONOLITH) {
    next.page = 'monolith'
  }
  if (next.page === 'monolith' && next.s && next.s !== MONOLITH) {
    next.page = 'microservices'
  }
  next.notFound = notFound
  return next
}
