export type BmcBlockId = 'cs' | 'vp' | 'ch' | 'cr' | 'rs' | 'kr' | 'ka' | 'kp' | 'co';

export interface BmcBackendBlock {
  id: BmcBlockId;
  name: string;
  shortName: string;
}

/**
 * The 9 BMC blocks as the backend spells them (milestone <-> block links, canvas blocks),
 * in the exact order Web's MilestoneFormModal lists them.
 */
export const BMC_BACKEND_BLOCKS: BmcBackendBlock[] = [
  { id: 'cs', name: 'Customer Segments', shortName: 'Segments' },
  { id: 'vp', name: 'Value Propositions', shortName: 'Value Prop' },
  { id: 'ch', name: 'Channels', shortName: 'Channels' },
  { id: 'cr', name: 'Customer Relationships', shortName: 'Relations' },
  { id: 'rs', name: 'Revenue Streams', shortName: 'Revenue' },
  { id: 'ka', name: 'Key Activities', shortName: 'Activities' },
  { id: 'kr', name: 'Key Resources', shortName: 'Resources' },
  { id: 'kp', name: 'Key Partnerships', shortName: 'Partners' },
  { id: 'co', name: 'Cost Structure', shortName: 'Costs' },
];

const ALIAS_TO_ID: Record<string, BmcBlockId> = {
  'key partnerships': 'kp',
  'key partners': 'kp',
  'value proposition': 'vp',
  'value propositions': 'vp',
  'customer segment': 'cs',
  'customer segments': 'cs',
  'revenue stream': 'rs',
  'revenue streams': 'rs',
  'cost structures': 'co',
  'cost structure': 'co',
  'key activity': 'ka',
  'key activities': 'ka',
  'key resource': 'kr',
  'key resources': 'kr',
  'customer relationship': 'cr',
  'customer relationships': 'cr',
  'channel': 'ch',
  'channels': 'ch',
};

export function bmcBlockIdByName(name: string | null | undefined): BmcBlockId | null {
  const n = (name ?? '').trim().toLowerCase();
  return (
    BMC_BACKEND_BLOCKS.find((b) => b.name.toLowerCase() === n)?.id ??
    ALIAS_TO_ID[n] ??
    null
  );
}

/** Short label for a backend block name ("Key Partnerships" -> "Partners"); unknown names pass through. */
export function bmcShortName(name: string): string {
  const id = bmcBlockIdByName(name);
  return id ? BMC_BACKEND_BLOCKS.find((b) => b.id === id)?.shortName ?? name : name;
}

/** The 6 business levers the standard roadmap template creates, in order. */
export const BUSINESS_LEVERS = [
  'Leadership & Strategy',
  'Operations & Product Delivery',
  'Sales & Revenue',
  'Marketing & Customer Growth',
  'HR & Talent',
  'Finance & Compliance',
] as const;
