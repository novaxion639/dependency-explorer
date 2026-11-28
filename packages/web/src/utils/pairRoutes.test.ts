import { describe, expect, it } from 'vitest'
import { APP, EMPLOYEES, FRONT, PUNCH, SCHED, WS, letterDataset, routeDataset, unconnectedDataset } from '../test/routeFixtures'
import { findRoutes } from './pairRoutes'

const map = routeDataset.map

describe('findRoutes', () => {
  it('finds the direct route', () => {
    expect(findRoutes(map, FRONT, SCHED).forward.map((route) => route.points)).toContainEqual([FRONT, SCHED])
  })

  it('finds 2- and 3-hop routes without revisiting a point', () => {
    expect(findRoutes(map, APP, EMPLOYEES).forward.map((route) => route.points)).toEqual([[APP, PUNCH, WS, EMPLOYEES]])
  })

  it('stops at 3 hops', () => {
    const chain = letterDataset([['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E']]).map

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
    const reversed = letterDataset([['A', 'B'], ['B', 'C']], [['reversed', [['B', 'C'], ['A', 'B']]]]).map

    expect(findRoutes(reversed, 'A', 'C').forward[0].flows).toEqual([])
  })

  it('ranks flow-backed, then direct, then by hops, then by name', () => {
    const ranked = letterDataset(
      [['A', 'Z'], ['Z', 'W'], ['W', 'B'], ['A', 'Y'], ['Y', 'B'], ['A', 'B'], ['A', 'X'], ['X', 'B']],
      [['via-x', [['A', 'X'], ['X', 'B']]]],
    ).map

    expect(findRoutes(ranked, 'A', 'B').forward.map((route) => route.points.join('>'))).toEqual(['A>X>B', 'A>B', 'A>Y>B', 'A>Z>W>B'])
  })

  it('returns empty groups when nothing connects', () => {
    expect(findRoutes(unconnectedDataset.map, EMPLOYEES, FRONT)).toEqual({ forward: [], backward: [] })
  })
})
