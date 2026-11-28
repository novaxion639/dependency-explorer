import { describe, expect, it } from 'vitest'
import { ConnectivityMapSchema } from '@dependency-explorer/data'
import { APP, EMPLOYEES, FRONT, PUNCH, SCHED, WS, autoPlanningFlow, routeConnections, routeDataset, routeServices } from '../test/routeFixtures'
import { findRoutes } from './pairRoutes'

const map = routeDataset.map

const link = (from: string, to: string) => ({
  from, to, sdkPackage: `${to}-sdk`, description: `${from} calls ${to}`, usedEndpoints: [], communicationType: 'sync', protocol: 'rest', authType: 'jwt',
})
const flowOf = (id: string, steps: Array<[string, string]>) => ({
  id, name: id, description: id, trigger: { actor: 'manager' }, primaryArea: 'planning',
  chapters: [{ title: id, summary: id, refs: [steps[0][0]] }],
  steps: steps.map(([from, to]) => ({ from, to, action: `${from} to ${to}` })),
})
const letterMap = (links: Array<[string, string]>, flows: object[] = []) => ConnectivityMapSchema.parse({
  services: [...new Set(links.flat())].map((name) => ({ name, type: 'typescript-microservice', description: name, endpoints: [] })),
  connections: links.map(([from, to]) => link(from, to)),
  flows,
})

describe('findRoutes', () => {
  it('finds the direct route', () => {
    expect(findRoutes(map, FRONT, SCHED).forward.map((route) => route.points)).toContainEqual([FRONT, SCHED])
  })

  it('finds 2- and 3-hop routes without revisiting a point', () => {
    expect(findRoutes(map, APP, EMPLOYEES).forward.map((route) => route.points)).toEqual([[APP, PUNCH, WS, EMPLOYEES]])
  })

  it('stops at 3 hops', () => {
    const chain = letterMap([['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E']])

    expect(findRoutes(chain, 'A', 'E').forward).toEqual([])
  })

  it('walks a flow step with no connection, back to the front', () => {
    const [reply] = findRoutes(map, FRONT, SCHED).backward

    expect(reply.points).toEqual([SCHED, FRONT])
    expect(reply.hops[0].connections).toEqual([])
    expect(reply.hops[0].step?.action).toBe('HTTP 200 {websocketId}')
  })

  it('merges protocols on one pair into one hop', () => {
    const { forward } = findRoutes(map, SCHED, APP)

    expect(forward.map((route) => route.points)).toEqual([[SCHED, APP]])
    expect(forward[0].hops[0].connections.map((connection) => connection.protocol)).toEqual(['rest', 'cdc'])
  })

  it('backs a hop with a suffixed step end', () => {
    const [route] = findRoutes(map, SCHED, APP).forward

    expect(route.hops[0].step?.toLane).toBe('skello-app (data)')
    expect(route.flows).toEqual([{ id: 'auto-planning', name: 'AI Auto-Planning' }])
  })

  it('backs a route only in step order', () => {
    const reversed = letterMap([['A', 'B'], ['B', 'C']], [flowOf('reversed', [['B', 'C'], ['A', 'B']])])

    expect(findRoutes(reversed, 'A', 'C').forward[0].flows).toEqual([])
  })

  it('ranks flow-backed, then direct, then by hops, then by name', () => {
    const ranked = letterMap(
      [['A', 'Z'], ['Z', 'W'], ['W', 'B'], ['A', 'Y'], ['Y', 'B'], ['A', 'B'], ['A', 'X'], ['X', 'B']],
      [flowOf('via-x', [['A', 'X'], ['X', 'B']])],
    )

    expect(findRoutes(ranked, 'A', 'B').forward.map((route) => route.points.join('>'))).toEqual(['A>X>B', 'A>B', 'A>Y>B', 'A>Z>W>B'])
  })

  it('returns empty groups when nothing connects', () => {
    const cut = ConnectivityMapSchema.parse({
      services: routeServices,
      connections: routeConnections.filter((connection) => connection.to !== EMPLOYEES),
      flows: [autoPlanningFlow],
    })

    expect(findRoutes(cut, EMPLOYEES, FRONT)).toEqual({ forward: [], backward: [] })
  })
})
