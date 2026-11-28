import { ConnectivityMapSchema, ListenerSurfaceSchema, ResourceSurfaceSchema } from '@dependency-explorer/data'
import type { ConnectivityMap } from '@dependency-explorer/data'
import type { Dataset } from '../utils/dataset'

export const FRONT = 'skello-app-front'
export const APP = 'skello-app'
export const SCHED = 'svc-automatic-scheduling'
export const PUNCH = 'svc-punch'
export const EMPLOYEES = 'svc-employees'
export const WS = 'svc-websockets-v2'

const DB = 'pg:skello_production'
export const USERS = `${DB}.users`
const SHIFTS = `${DB}.shifts`
const SHIFTS_QUEUE = 'sqs:shiftsQueue'
const SHIFTS_DLQ = 'sqs:shiftsQueueDlq'
const BUS = 'kinesis:skelloapp-bus'
const EXTRA_TABLES = ['t1', 't2', 't3', 't4', 't5', 't6', 't7'].map((name) => `${DB}.${name}`)
const pins = { [APP]: '0123456789abcdef0123456789abcdef01234567' }

const service = (name: string, type: string, endpoints: object[] = []) => ({ name, type, description: name, endpoints })
const endpoint = (id: string, method: string, path: string) => ({ id, method, path, description: path, useCase: path, params: [], response: {} })
const connection = (from: string, to: string, protocol: string, usedEndpoints: string[] = []) => ({
  from, to, sdkPackage: `${to}-sdk`, description: `${from} reaches ${to} over ${protocol}`, usedEndpoints,
  communicationType: protocol === 'rest' ? 'sync' : 'async', protocol, authType: protocol === 'rest' ? 'jwt' : 'iam-role',
})
const resource = (id: string, kind: string, store: string, extra: object = {}) => ({ id, kind, store, name: id.split(/[.:]/).pop() ?? id, evidence: ['skello-app:db/schema.rb'], ...extra })
const relation = (resourceId: string, kind: string, serviceName: string, target?: string) => ({ resource: resourceId, relation: kind, service: serviceName, target, grade: 'code' })

const autoPlanningFlow = {
  id: 'auto-planning',
  name: 'AI Auto-Planning',
  description: 'A manager generates a planning.',
  trigger: { actor: 'manager' },
  primaryArea: 'planning',
  chapters: [{ title: 'Generate', summary: 'The manager generates a planning', refs: [FRONT] }],
  steps: [
    { from: FRONT, to: SCHED, action: 'POST /automatic_assignment/compute' },
    { from: SCHED, to: FRONT, action: 'HTTP 200 {websocketId}' },
    { from: SCHED, to: 'skello-app (data)', action: 'GET /v3/api/automatic_scheduling/users' },
  ],
  infraNodes: [{ id: 'pg-read', type: 'postgresql', label: 'read database', resources: [USERS] }],
  infraEdges: [{ from: 'skello-app (data)', to: 'pg-read' }],
}

const routeServices = [
  service(FRONT, 'vue-frontend'),
  service(APP, 'rails-monolith', [endpoint('users', 'GET', '/v3/api/automatic_scheduling/users')]),
  service(SCHED, 'typescript-microservice', [endpoint('compute', 'POST', '/automatic_assignment/compute')]),
  service(PUNCH, 'typescript-microservice'),
  service(EMPLOYEES, 'typescript-microservice'),
  service(WS, 'typescript-microservice'),
]

const routeConnections = [
  connection(FRONT, SCHED, 'rest', ['compute']),
  connection(SCHED, APP, 'rest', ['users']),
  connection(SCHED, APP, 'cdc'),
  connection(APP, PUNCH, 'sqs'),
  connection(PUNCH, WS, 'sqs'),
  connection(WS, EMPLOYEES, 'rest'),
]

const resources = ResourceSurfaceSchema.parse({
  resources: [
    resource(USERS, 'table', 'postgresql', { owner: APP }),
    resource(SHIFTS, 'table', 'postgresql', { owner: APP }),
    resource(SHIFTS_QUEUE, 'queue', 'sqs', { owner: APP }),
    resource(SHIFTS_DLQ, 'queue', 'sqs', { owner: APP }),
    resource(BUS, 'stream', 'kinesis'),
    ...EXTRA_TABLES.map((id) => resource(id, 'table', 'postgresql', { owner: APP })),
  ],
  relations: [
    relation(USERS, 'writes', APP),
    relation(USERS, 'reads', SCHED),
    relation(SHIFTS_QUEUE, 'produces', APP),
    relation(SHIFTS_QUEUE, 'consumes', PUNCH),
    relation(SHIFTS_QUEUE, 'dead-letters-to', APP, SHIFTS_DLQ),
    relation(SHIFTS, 'feeds', APP, BUS),
    relation(BUS, 'consumes', PUNCH),
    ...EXTRA_TABLES.flatMap((id) => [relation(id, 'writes', APP), relation(id, 'reads', SCHED)]),
  ],
  pins,
})

export const routeDataset: Dataset = {
  map: ConnectivityMapSchema.parse({ services: routeServices, connections: routeConnections, flows: [autoPlanningFlow] }),
  resources,
  listeners: ListenerSurfaceSchema.parse({ listeners: [], writeSites: [], pins }),
  relations: resources.relations,
  notes: {},
}

const routeMapWith = (connections: object[], flows: object[]): ConnectivityMap => ConnectivityMapSchema.parse({ services: routeServices, connections, flows })

const billingFlow = {
  id: 'billing-sync', name: 'Billing Sync', description: 'Both sides report to the billing provider.', trigger: { actor: 'system (cron)' }, primaryArea: 'billing',
  chapters: [{ title: 'Report', summary: 'Both sides report', refs: [FRONT] }],
  steps: [{ from: FRONT, to: 'stripe', action: 'report usage' }, { from: EMPLOYEES, to: 'stripe', action: 'report seats' }],
}

export const unconnectedDataset: Dataset = {
  ...routeDataset,
  map: routeMapWith(routeConnections.filter((link) => link.to !== EMPLOYEES), [autoPlanningFlow, billingFlow]),
}

const flowOf = (id: string, steps: Array<[string, string]>) => ({
  id, name: id, description: id, trigger: { actor: 'manager' }, primaryArea: 'planning',
  chapters: [{ title: id, summary: id, refs: [steps[0][0]] }],
  steps: steps.map(([from, to]) => ({ from, to, action: `${from} to ${to}` })),
})

export function letterDataset(links: Array<[string, string]>, flows: Array<[string, Array<[string, string]>]> = []): Dataset {
  return {
    ...routeDataset,
    map: ConnectivityMapSchema.parse({
      services: [...new Set(links.flat())].map((name) => service(name, 'typescript-microservice')),
      connections: links.map(([from, to]) => connection(from, to, 'rest')),
      flows: flows.map(([id, steps]) => flowOf(id, steps)),
    }),
  }
}
