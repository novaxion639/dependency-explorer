import { Fragment } from 'react'
import { selectServicePatch } from '../../hooks/useUrlState'
import { NavLink } from '../../shell/NavLink'
import type { Hop, PairRoute } from '../../utils/pairRoutes'
import styles from './routes.module.css'

export const hopProtocols = (hop: Hop): string[] => [...new Set(hop.connections.map(connection => connection.protocol))]

export function RouteStrip({ route }: { route: PairRoute }) {
  return (
    <ol aria-label="Route" className={styles.strip}>
      <li><NavLink patch={selectServicePatch(route.points[0])}>{route.points[0]}</NavLink></li>
      {route.hops.map(hop => (
        <Fragment key={hop.to}>
          <li className={styles.arrow}>
            <span>{hopProtocols(hop).join(' + ') || 'flow step'}</span>
            <span aria-hidden="true">→</span>
          </li>
          <li><NavLink patch={selectServicePatch(hop.to)}>{hop.to}</NavLink></li>
        </Fragment>
      ))}
    </ol>
  )
}
