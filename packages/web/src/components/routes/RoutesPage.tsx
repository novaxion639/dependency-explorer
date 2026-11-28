import { useState } from 'react'
import { stepService } from '@dependency-explorer/data'
import { SkButton } from '@skelloapp/skello-ds-web'
import { flowPatch } from '../../hooks/useUrlState'
import { NavLink } from '../../shell/NavLink'
import type { Dataset } from '../../utils/dataset'
import { findRoutes, type PairRoute } from '../../utils/pairRoutes'
import { plural } from '../../utils/plural'
import { HopCard } from './HopCard'
import { ReliedOn } from './ReliedOn'
import { RoutePickers } from './RoutePickers'
import { RouteStrip } from './RouteStrip'
import { SharedResources } from './SharedResources'
import styles from './routes.module.css'

const OTHER_ROUTES_SHOWN = 5

interface Props {
  data: Dataset
  a: string | null
  b: string | null
  onPick: (a: string | null, b: string | null) => void
}

const isPinned = (route: PairRoute) => route.flows.length > 0 || route.hops.length === 1

function RouteItem({ route, data }: { route: PairRoute; data: Dataset }) {
  return (
    <li className={styles.route}>
      <RouteStrip route={route} />
      {route.flows.length > 0 && (
        <p className={styles.muted}>
          Taken by {route.flows.map((flow, index) => (
            <span key={flow.id}>{index > 0 && ', '}<NavLink patch={flowPatch(flow.id)}>{flow.name}</NavLink></span>
          ))}
        </p>
      )}
      <ol aria-label="Hops" className={styles.hops}>
        {route.hops.map(hop => <li key={hop.to}><HopCard hop={hop} data={data} backed={route.flows.length > 0} /></li>)}
      </ol>
    </li>
  )
}

function RouteGroup({ from, to, routes, data }: { from: string; to: string; routes: PairRoute[]; data: Dataset }) {
  const [showAll, setShowAll] = useState(false)
  const limit = routes.filter(isPinned).length + OTHER_ROUTES_SHOWN
  const shown = showAll ? routes : routes.slice(0, limit)
  const hidden = routes.length - shown.length
  return (
    <section aria-label={`${from} → ${to}`} className={styles.group}>
      <h2>{from} → {to}</h2>
      {routes.length === 0 && <p className={styles.muted}>No route of 3 hops or fewer in this direction.</p>}
      <ol className={styles.routes}>
        {shown.map(route => <RouteItem key={route.points.join('>')} route={route} data={data} />)}
      </ol>
      {hidden > 0 && <SkButton variant="text" size="small" className={styles.more} onClick={() => setShowAll(true)}>Show {plural(hidden, 'more route')}</SkButton>}
    </section>
  )
}

function NoRoute({ data, a, b }: { data: Dataset; a: string; b: string }) {
  const flows = data.map.flows.filter(flow => {
    const points = new Set(flow.steps.flatMap(step => [stepService(step.from), stepService(step.to)]))
    return points.has(a) && points.has(b)
  })
  return (
    <section aria-label="No route" className={styles.group}>
      <p>No route of 3 hops or fewer between {a} and {b}</p>
      {flows.length > 0 && (
        <ul aria-label="Flows that mention both" className={styles.plain}>
          {flows.map(flow => <li key={flow.id}><NavLink patch={flowPatch(flow.id)}>{flow.name}</NavLink></li>)}
        </ul>
      )}
    </section>
  )
}

function PairRoutes({ data, a, b }: { data: Dataset; a: string; b: string }) {
  const { forward, backward } = findRoutes(data.map, a, b)
  return (
    <>
      {forward.length === 0 && backward.length === 0 && <NoRoute data={data} a={a} b={b} />}
      {(forward.length > 0 || backward.length > 0) && (
        <>
          <RouteGroup key={`${a}>${b}`} from={a} to={b} routes={forward} data={data} />
          <RouteGroup key={`${b}>${a}`} from={b} to={a} routes={backward} data={data} />
        </>
      )}
      <SharedResources data={data} a={a} b={b} />
      <div className={styles.relied}>
        <ReliedOn data={data} service={a} />
        <ReliedOn data={data} service={b} />
      </div>
    </>
  )
}

export function RoutesPage({ data, a, b, onPick }: Props) {
  return (
    <section aria-label="Routes" className={styles.page}>
      <h1>Routes</h1>
      <p className={styles.muted}>How two points connect, hop by hop: what passes and what carries it.</p>
      <RoutePickers key={`${a}>${b}`} names={data.map.services.map(service => service.name)} a={a} b={b} onPick={onPick} />
      {a && b && <PairRoutes data={data} a={a} b={b} />}
    </section>
  )
}
