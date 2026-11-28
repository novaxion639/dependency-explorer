import { describe, expect, it } from 'vitest'
import { APP, EMPLOYEES, FRONT, PUNCH, SCHED, USERS, routeDataset } from '../test/routeFixtures'
import { findRoutes } from './pairRoutes'
import { busiestOwner, carriersOf, carriesResources, laneInfra, reliedOn, sharedResources } from './routeResources'

const map = routeDataset.map
const [flow] = map.flows
const hopOf = (from: string, to: string) => findRoutes(map, from, to).forward[0].hops[0]
const hopOnRoute = (start: string, end: string, index: number) => findRoutes(map, start, end).forward[0].hops[index]
const tables = ['t1', 't2', 't3', 't4', 't5', 't6', 't7'].map((name) => `pg:skello_production.${name}`)

describe('carriers', () => {
  it('carries nothing on a rest-only hop', () => {
    expect(carriesResources(hopOf(FRONT, SCHED))).toBe(false)
  })

  it('matches carriers in either direction on a cdc hop', () => {
    const carriers = carriersOf(hopOf(SCHED, APP), routeDataset)

    expect(carriers.map((carrier) => carrier.resource.id)).toEqual([...tables, USERS])
    expect(new Set(carriers.map((carrier) => `${carrier.fromRelation}/${carrier.toRelation}`))).toEqual(new Set(['reads/writes']))
  })

  it('shows the carriers of a hop that merges rest and cdc', () => {
    expect(carriesResources(hopOf(SCHED, APP))).toBe(true)
  })

  it("takes a feeds relation's target as the carrier", () => {
    const bus = carriersOf(hopOf(APP, PUNCH), routeDataset).find((carrier) => carrier.resource.id === 'kinesis:skelloapp-bus')

    expect(bus).toMatchObject({ fromRelation: 'feeds', toRelation: 'consumes' })
  })

  it('attaches the dead-letter queue', () => {
    const queue = carriersOf(hopOf(APP, PUNCH), routeDataset).find((carrier) => carrier.resource.id === 'sqs:shiftsQueue')

    expect(queue?.deadLetter?.id).toBe('sqs:shiftsQueueDlq')
  })

  it('returns no carriers when none match', () => {
    const punchToWs = hopOnRoute(APP, EMPLOYEES, 1)

    expect(carriersOf(punchToWs, routeDataset)).toEqual([])
    expect(carriesResources(punchToWs)).toBe(true)
  })

  it('names the owner most carriers share', () => {
    expect(busiestOwner(carriersOf(hopOf(SCHED, APP), routeDataset))).toBe(APP)
  })

  it('names no owner without carriers', () => {
    expect(busiestOwner([])).toBeNull()
  })
})

describe('what each point touches', () => {
  it("lists what both points touch, with each side's relations", () => {
    expect(sharedResources(SCHED, APP, routeDataset)).toContainEqual(expect.objectContaining({ resource: expect.objectContaining({ id: USERS }), a: ['reads'], b: ['writes'] }))
  })

  it('keeps the lane variant for infra', () => {
    expect(laneInfra(flow, 'skello-app (data)').map((node) => node.id)).toEqual(['pg-read'])
    expect(laneInfra(flow, APP)).toEqual([])
  })

  it('lists what a service reads and writes once each', () => {
    const ids = reliedOn(APP, routeDataset).map((resource) => resource.id)

    expect(ids).toHaveLength(new Set(ids).size)
    expect(ids).toHaveLength(10)
  })
})
