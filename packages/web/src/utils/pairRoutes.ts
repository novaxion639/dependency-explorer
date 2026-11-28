import { stepService } from '@dependency-explorer/data'
import type { ConnectivityMap, ServiceConnection, ServiceFlow } from '@dependency-explorer/data'

export const ROUTE_HOP_LIMIT = 3

export interface HopStep { flowId: string; flowName: string; action: string; fromLane: string; toLane: string }
export interface Hop { from: string; to: string; connections: ServiceConnection[]; step: HopStep | null }
export interface PairRoute { points: string[]; hops: Hop[]; flows: Array<{ id: string; name: string }> }
export interface RouteGroups { forward: PairRoute[]; backward: PairRoute[] }

type Graph = Map<string, Map<string, ServiceConnection[]>>

function buildGraph(map: ConnectivityMap): Graph {
  const graph: Graph = new Map()
  const edge = (from: string, to: string): ServiceConnection[] => {
    const out = graph.get(from) ?? new Map<string, ServiceConnection[]>()
    graph.set(from, out)
    const connections = out.get(to) ?? []
    out.set(to, connections)
    return connections
  }
  for (const connection of map.connections) {
    edge(connection.from, connection.to).push(connection)
  }
  for (const step of map.flows.flatMap((flow) => flow.steps)) {
    const from = stepService(step.from)
    const to = stepService(step.to)
    if (from !== to) {
      edge(from, to)
    }
  }
  return graph
}

function simplePaths(graph: Graph, start: string, end: string): string[][] {
  const paths: string[][] = []
  const walk = (path: string[]) => {
    const last = path[path.length - 1]
    if (last === end) {
      paths.push(path)
      return
    }
    if (path.length > ROUTE_HOP_LIMIT) {
      return
    }
    for (const next of graph.get(last)?.keys() ?? []) {
      if (!path.includes(next)) {
        walk([...path, next])
      }
    }
  }
  if (start !== end) {
    walk([start])
  }
  return paths
}

function backingSteps(flow: ServiceFlow, points: string[]): HopStep[] | null {
  const steps: HopStep[] = []
  let earliest = 0
  for (let hop = 0; hop < points.length - 1; hop++) {
    const index = flow.steps.findIndex((step, at) => at >= earliest && stepService(step.from) === points[hop] && stepService(step.to) === points[hop + 1])
    if (index < 0) {
      return null
    }
    const step = flow.steps[index]
    steps.push({ flowId: flow.id, flowName: flow.name, action: step.action, fromLane: step.from, toLane: step.to })
    earliest = index + 1
  }
  return steps
}

function toRoute(map: ConnectivityMap, graph: Graph, points: string[]): PairRoute {
  const backings = map.flows.flatMap((flow) => {
    const steps = backingSteps(flow, points)
    return steps ? [{ flow, steps }] : []
  })
  const hops = points.slice(1).map((to, index): Hop => {
    const from = points[index]
    const connections = graph.get(from)?.get(to) ?? []
    const describing = connections.length === 0 ? map.flows.flatMap((flow) => backingSteps(flow, [from, to]) ?? [])[0] : undefined
    return { from, to, connections, step: backings[0]?.steps[index] ?? describing ?? null }
  })
  return { points, hops, flows: backings.map(({ flow }) => ({ id: flow.id, name: flow.name })) }
}

const byRank = (left: PairRoute, right: PairRoute): number =>
  Number(right.flows.length > 0) - Number(left.flows.length > 0)
  || Number(right.points.length === 2) - Number(left.points.length === 2)
  || left.points.length - right.points.length
  || left.points.join('>').localeCompare(right.points.join('>'))

export function findRoutes(map: ConnectivityMap, a: string, b: string): RouteGroups {
  const graph = buildGraph(map)
  const group = (start: string, end: string) => simplePaths(graph, start, end).map((points) => toRoute(map, graph, points)).sort(byRank)
  return { forward: group(a, b), backward: group(b, a) }
}
