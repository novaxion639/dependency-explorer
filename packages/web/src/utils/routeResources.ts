import type { FlowInfraNode, Protocol, Resource, ResourceRelation, ServiceFlow } from '@dependency-explorer/data'
import type { Dataset } from './dataset'
import type { Hop } from './pairRoutes'

type RelationKind = ResourceRelation['relation']

const CARRIED_PROTOCOLS = new Set<Protocol>(['sqs', 'sns', 'kinesis', 'cdc', 'mongodb', 'postgresql', 's3'])
const WRITER_RELATIONS = new Set<RelationKind>(['writes', 'produces', 'feeds'])
const READER_RELATIONS = new Set<RelationKind>(['reads', 'consumes'])
export const CARRIERS_SHOWN = 5

export interface Carrier { resource: Resource; fromRelation: RelationKind; toRelation: RelationKind; deadLetter: Resource | null }
export interface SharedResource { resource: Resource; a: RelationKind[]; b: RelationKind[] }

export const carriesResources = (hop: Hop): boolean => hop.connections.some((connection) => CARRIED_PROTOCOLS.has(connection.protocol))

const carriedId = (relation: ResourceRelation): string => relation.relation === 'feeds' ? relation.target ?? relation.resource : relation.resource

function relationsBy(service: string, kinds: Set<RelationKind>, relations: ResourceRelation[]): Map<string, RelationKind> {
  const byResource = new Map<string, RelationKind>()
  for (const relation of relations) {
    if (relation.service === service && kinds.has(relation.relation) && !byResource.has(carriedId(relation))) {
      byResource.set(carriedId(relation), relation.relation)
    }
  }
  return byResource
}

const resourceIndex = (data: Dataset) => new Map(data.resources.resources.map((resource) => [resource.id, resource]))

export function carriersOf(hop: Hop, data: Dataset): Carrier[] {
  const byId = resourceIndex(data)
  const fromWrites = relationsBy(hop.from, WRITER_RELATIONS, data.relations)
  const fromReads = relationsBy(hop.from, READER_RELATIONS, data.relations)
  const toWrites = relationsBy(hop.to, WRITER_RELATIONS, data.relations)
  const toReads = relationsBy(hop.to, READER_RELATIONS, data.relations)
  const pairs = new Map<string, [RelationKind, RelationKind]>()
  for (const [id, toRelation] of toReads) {
    const fromRelation = fromWrites.get(id)
    if (fromRelation) {
      pairs.set(id, [fromRelation, toRelation])
    }
  }
  for (const [id, fromRelation] of fromReads) {
    const toRelation = toWrites.get(id)
    if (toRelation && !pairs.has(id)) {
      pairs.set(id, [fromRelation, toRelation])
    }
  }
  const deadLetters = new Map(data.relations.flatMap((relation) => relation.relation === 'dead-letters-to' && relation.target ? [[relation.resource, relation.target]] : []))
  const deadLetterOf = (id: string) => byId.get(deadLetters.get(id) ?? '') ?? null
  return [...pairs].sort(([left], [right]) => left.localeCompare(right)).flatMap(([id, [fromRelation, toRelation]]) => {
    const resource = byId.get(id)
    return resource ? [{ resource, fromRelation, toRelation, deadLetter: deadLetterOf(id) }] : []
  })
}

export function busiestOwner(carriers: Carrier[]): string | null {
  const counts = new Map<string, number>()
  for (const { resource } of carriers) {
    if (resource.owner) {
      counts.set(resource.owner, (counts.get(resource.owner) ?? 0) + 1)
    }
  }
  return [...counts].sort(([, left], [, right]) => right - left)[0]?.[0] ?? null
}

function relationsOf(service: string, relations: ResourceRelation[]): Map<string, RelationKind[]> {
  const byResource = new Map<string, RelationKind[]>()
  for (const relation of relations) {
    const kinds = byResource.get(relation.resource) ?? []
    if (relation.service === service && !kinds.includes(relation.relation)) {
      byResource.set(relation.resource, [...kinds, relation.relation])
    }
  }
  return byResource
}

export function sharedResources(a: string, b: string, data: Dataset): SharedResource[] {
  const byId = resourceIndex(data)
  const aRelations = relationsOf(a, data.relations)
  const bRelations = relationsOf(b, data.relations)
  return [...aRelations].sort(([left], [right]) => left.localeCompare(right)).flatMap(([id, aKinds]) => {
    const resource = byId.get(id)
    const bKinds = bRelations.get(id)
    return resource && bKinds ? [{ resource, a: aKinds, b: bKinds }] : []
  })
}

export function laneInfra(flow: ServiceFlow, lane: string): FlowInfraNode[] {
  const attached = new Set((flow.infraEdges ?? []).flatMap((edge) => edge.from === lane ? [edge.to] : edge.to === lane ? [edge.from] : []))
  return (flow.infraNodes ?? []).filter((node) => attached.has(node.id))
}

export function reliedOn(service: string, data: Dataset): Resource[] {
  const byId = resourceIndex(data)
  return [...relationsOf(service, data.relations).keys()].sort().flatMap((id) => byId.get(id) ?? [])
}
