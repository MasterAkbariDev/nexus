import { randomUUID } from 'node:crypto';
import type { Prisma } from '../../generated/prisma/client';
import type {
  CustomerStatus,
  DealStage,
  OrderStatus,
} from '../../generated/prisma/enums';

type SampleCustomer = {
  name: string;
  company: string;
  status: CustomerStatus;
  daysAgo: number;
};

const customers = {
  brightlane: {
    name: 'Olivia Carter',
    company: 'Brightlane',
    status: 'ACTIVE',
    daysAgo: 112,
  },
  crestview: {
    name: 'Daniel Kim',
    company: 'Crestview Services',
    status: 'ACTIVE',
    daysAgo: 68,
  },
  vector: {
    name: 'Isabelle Nguyen',
    company: 'Vector Labs',
    status: 'ACTIVE',
    daysAgo: 56,
  },
  northpoint: {
    name: 'Marcus Reed',
    company: 'Northpoint',
    status: 'ACTIVE',
    daysAgo: 47,
  },
  riverside: {
    name: 'Avery Brooks',
    company: 'Riverside Works',
    status: 'PROSPECT',
    daysAgo: 26,
  },
  solidway: {
    name: 'Ethan Park',
    company: 'Solidway Electric',
    status: 'ACTIVE',
    daysAgo: 24,
  },
  alder: {
    name: 'Sofia Alvarez',
    company: 'Alder Facilities',
    status: 'PROSPECT',
    daysAgo: 18,
  },
  harbor: {
    name: 'Nadia Rahimi',
    company: 'Harbor Maintenance',
    status: 'ACTIVE',
    daysAgo: 13,
  },
  juniper: {
    name: 'Maya Chen',
    company: 'Juniper Mechanical',
    status: 'PROSPECT',
    daysAgo: 9,
  },
  everpeak: {
    name: 'Noah Bennett',
    company: 'Everpeak',
    status: 'INACTIVE',
    daysAgo: 38,
  },
} satisfies Record<string, SampleCustomer>;

type CustomerKey = keyof typeof customers;

const orders: readonly [
  CustomerKey,
  string,
  OrderStatus,
  number,
  number,
  number,
][] = [
  ['crestview', 'Crew onboarding workshop', 'CONFIRMED', 950, 3, 2],
  ['harbor', 'Dispatch workflow audit', 'DRAFT', 1800, 1, 1],
  ['brightlane', 'Technician training', 'FULFILLED', 850, 6, 3],
  ['vector', 'Inspection forms setup', 'FULFILLED', 1250, 2, 6],
  ['solidway', 'Safety checklist workshop', 'FULFILLED', 780, 4, 8],
  ['northpoint', 'Reporting rollout', 'FULFILLED', 2200, 2, 11],
  ['brightlane', 'Priority support renewal', 'FULFILLED', 1800, 3, 14],
  ['harbor', 'Route review', 'FULFILLED', 1600, 1, 10],
  ['vector', 'Asset data cleanup', 'FULFILLED', 1600, 4, 17],
  ['crestview', 'Dispatch proof of concept', 'FULFILLED', 1850, 3, 20],
  ['northpoint', 'Mobile checklist setup', 'FULFILLED', 700, 5, 23],
  ['brightlane', 'Quarterly planning', 'FULFILLED', 1400, 3, 25],
  ['solidway', 'Crew intake templates', 'FULFILLED', 900, 4, 28],
  ['crestview', 'Legacy import trial', 'CANCELLED', 1200, 1, 29],
  ['vector', 'Site reporting package', 'FULFILLED', 2600, 2, 33],
  ['northpoint', 'Dispatch supervisor training', 'FULFILLED', 1100, 3, 39],
  ['brightlane', 'Field workflow setup', 'FULFILLED', 1700, 4, 46],
  ['crestview', 'Initial discovery', 'FULFILLED', 1450, 2, 56],
  ['brightlane', 'Asset tracking pilot', 'FULFILLED', 1600, 3, 70],
  ['brightlane', 'Service review', 'FULFILLED', 1150, 2, 83],
];

const opportunities: readonly [
  CustomerKey,
  string,
  DealStage,
  number,
  number,
][] = [
  ['crestview', 'Crestview dispatch rollout', 'PROPOSAL', 18_400, 1],
  ['brightlane', 'Brightlane support renewal', 'PROPOSAL', 12_800, 5],
  ['solidway', 'Solidway crew training', 'PROPOSAL', 7_200, 7],
  ['harbor', 'Harbor route planning', 'QUALIFIED', 14_600, 2],
  ['vector', 'Vector inspection upgrade', 'QUALIFIED', 10_300, 4],
  ['alder', 'Alder work order migration', 'QUALIFIED', 16_200, 8],
  ['northpoint', 'Northpoint asset sync', 'QUALIFIED', 8_700, 9],
  ['juniper', 'Juniper mobile onboarding', 'NEW', 6_000, 1],
  ['riverside', 'Riverside seasonal dispatch', 'NEW', 9_600, 3],
  ['harbor', 'Harbor contractor portal', 'NEW', 11_200, 5],
  ['alder', 'Alder inspection templates', 'NEW', 5_400, 6],
  ['vector', 'Vector reporting bundle', 'WON', 22_400, 5],
  ['brightlane', 'Brightlane crew onboarding', 'WON', 15_600, 11],
  ['northpoint', 'Northpoint pilot expansion', 'WON', 13_200, 16],
  ['everpeak', 'Everpeak single-site trial', 'LOST', 4_800, 12],
  ['crestview', 'Crestview legacy import', 'LOST', 3_600, 17],
];

const notes: readonly [CustomerKey, string, number][] = [
  [
    'crestview',
    'The dispatch manager approved the pilot. The rollout covers three crews and needs a supervisor handover.',
    2,
  ],
  [
    'brightlane',
    'Review the training feedback before sending the annual support renewal.',
    4,
  ],
  [
    'harbor',
    'The maintenance team wants to compare routes from two depots before choosing a rollout plan.',
    5,
  ],
];

export async function seedSampleWorkspace(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  now: Date,
) {
  const date = (daysAgo: number) =>
    new Date(now.valueOf() - daysAgo * 86_400_000);
  const customerIds = Object.fromEntries(
    Object.keys(customers).map((key) => [key, randomUUID()]),
  ) as Record<CustomerKey, string>;

  const sampleCustomers = Object.entries(customers).map(([key, customer]) => {
    const id = customerIds[key as CustomerKey];
    const { name, company, status, daysAgo } = customer;
    return {
      id,
      workspaceId,
      name,
      company,
      status,
      email: name.toLowerCase().replace(' ', '.') + '@example.test',
      createdAt: date(daysAgo),
    };
  });

  const suffix = workspaceId.replaceAll('-', '').slice(0, 12).toUpperCase();
  const sampleOrders = orders.map(
    (
      [customer, description, status, unitDollars, quantity, daysAgo],
      index,
    ) => {
      const id = randomUUID();
      const unitCents = BigInt(unitDollars) * 100n;
      return {
        order: {
          id,
          workspaceId,
          reference: 'NX-' + suffix + '-' + String(index + 1).padStart(2, '0'),
          customerId: customerIds[customer],
          customerName: customers[customer].name,
          status,
          totalCents: unitCents * BigInt(quantity),
          createdAt: date(daysAgo),
          fulfilledAt: status === 'FULFILLED' ? date(daysAgo - 1) : null,
        },
        line: { orderId: id, description, unitCents, quantity, position: 0 },
      };
    },
  );

  const sampleDeals = opportunities.map(
    ([customer, title, stage, dollars, daysAgo]) => ({
      id: randomUUID(),
      workspaceId,
      title,
      stage,
      valueCents: BigInt(dollars) * 100n,
      customerId: customerIds[customer],
      customerName: customers[customer].name,
      createdAt: date(daysAgo + 4),
      updatedAt: date(daysAgo),
    }),
  );

  await tx.customer.createMany({ data: sampleCustomers });
  await tx.order.createMany({ data: sampleOrders.map(({ order }) => order) });
  await tx.orderLine.createMany({ data: sampleOrders.map(({ line }) => line) });
  await tx.deal.createMany({ data: sampleDeals });
  await tx.customerNote.createMany({
    data: notes.map(([customer, body, daysAgo]) => ({
      customerId: customerIds[customer],
      body,
      authorName: 'Sample workspace',
      createdAt: date(daysAgo),
    })),
  });
  await tx.activityEvent.createMany({
    data: [
      ...sampleOrders.map(({ order }) => ({
        workspaceId,
        kind: 'ORDER' as const,
        action: 'CREATED',
        entityId: order.id,
        actorName: 'Sample workspace',
        label: order.reference,
        customerId: order.customerId,
        createdAt: order.createdAt,
        detail: 'DRAFT',
      })),
      ...sampleDeals.map((deal) => ({
        workspaceId,
        kind: 'DEAL' as const,
        action: deal.stage === 'NEW' ? 'CREATED' : 'MOVED',
        entityId: deal.id,
        actorName: 'Sample workspace',
        label: deal.title,
        customerId: deal.customerId,
        createdAt: deal.updatedAt,
        detail: deal.stage,
      })),
    ],
  });
}
