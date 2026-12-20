import fs from 'node:fs/promises';
import path from 'node:path';
import type { MyTimeLocation } from './mytimeSales.js';
import type { QneProject } from './qneLookups.js';

export type GroupingMode = 'daily-branch' | 'per-ticket';
export type ServiceLineMode = 'itemized' | 'consolidated';
export type DiscountMode = 'separate-line' | 'item-discount';

export interface QneMappingConfig {
  locationToProject: Record<string, number>;
  paymentTypeToAccount: Record<string, string>;
  defaults: {
    customerId: number;
    serviceMode: ServiceLineMode;
    discountMode: DiscountMode;
    serviceTaxCode: string;
    productTaxCode: string;
    consolidatedServiceStockCode: string;
    discountStockCode: string;
    isTaxInclusive: boolean;
  };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const MAPPINGS_FILE = path.join(DATA_DIR, 'qne-mappings.json');

const DEFAULT_CONFIG: QneMappingConfig = {
  locationToProject: {},
  paymentTypeToAccount: {},
  defaults: {
    customerId: 1215114,
    serviceMode: 'itemized',
    discountMode: 'separate-line',
    serviceTaxCode: 'SR-SPS',
    productTaxCode: 'SR-SP',
    consolidatedServiceStockCode: 'SERVICE REVENUE',
    discountStockCode: 'SERVICE DISCOUNT',
    isTaxInclusive: true,
  },
};

function normalizeBranchName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/\blay\s*bare\s*plus\b/g, 'lay bare plus')
    .replace(/\blay\s*bare\b/g, 'lay bare')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function autoMatchLocationProjects(
  locations: MyTimeLocation[],
  projects: QneProject[],
  existingMap: Record<string, number>
): Record<string, number> {
  const merged: Record<string, number> = { ...existingMap };
  const activeProjects = projects.filter((p) => p.isActive);
  const allProjects = activeProjects.length > 0 ? activeProjects : projects;

  const byExact = new Map<string, QneProject>();
  const byNorm = new Map<string, QneProject>();
  for (const proj of allProjects) {
    if (!proj.name) continue;
    byExact.set(proj.name.toLowerCase().trim(), proj);
    byNorm.set(normalizeBranchName(proj.name), proj);
  }

  for (const loc of locations) {
    const key = String(loc.mytime_id);
    if (merged[key]) continue;
    const rawName = (loc.nickname || '').trim();
    if (!rawName || rawName.toLowerCase() === 'template') continue;

    const exact = byExact.get(rawName.toLowerCase());
    if (exact) {
      merged[key] = exact.id;
      continue;
    }

    const norm = byNorm.get(normalizeBranchName(rawName));
    if (norm) {
      merged[key] = norm.id;
    }
  }

  return merged;
}

export async function loadQneMappingConfig(): Promise<QneMappingConfig> {
  try {
    const raw = await fs.readFile(MAPPINGS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<QneMappingConfig>;
    return {
      locationToProject: parsed.locationToProject ?? {},
      paymentTypeToAccount: parsed.paymentTypeToAccount ?? {},
      defaults: {
        ...DEFAULT_CONFIG.defaults,
        ...(parsed.defaults ?? {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_CONFIG);
  }
}

export async function saveQneMappingConfig(
  next: Partial<QneMappingConfig>
): Promise<QneMappingConfig> {
  const current = await loadQneMappingConfig();
  const updated: QneMappingConfig = {
    locationToProject: next.locationToProject ?? current.locationToProject,
    paymentTypeToAccount: next.paymentTypeToAccount ?? current.paymentTypeToAccount,
    defaults: {
      ...current.defaults,
      ...(next.defaults ?? {}),
    },
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(MAPPINGS_FILE, JSON.stringify(updated, null, 2), 'utf8');
  return updated;
}
