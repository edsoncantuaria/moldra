import planosConfig from '../../config/planos.json';

export interface PlanDefinition {
  id: string;
  name: string;
  priceCents: number;
  priceLabel: string;
  period: string;
  summary: string;
  limits: {
    mau: number | null;
    apps: number | null;
    auditRetentionDays: number;
  };
  features: string[];
}

export interface PlansCatalog {
  demoNotice: string;
  currency: string;
  plans: PlanDefinition[];
}

export const PLANS_CATALOG: PlansCatalog = planosConfig as PlansCatalog;

export function getPlanById(planId: string): PlanDefinition | undefined {
  return PLANS_CATALOG.plans.find((p) => p.id === planId);
}

export function formatBrlCents(cents: number): string {
  const value = (cents / 100).toFixed(2).replace('.', ',');
  const [whole, dec] = value.split(',');
  const grouped = (whole ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `R$ ${grouped},${dec ?? '00'}`;
}

export interface InstallmentSlice {
  number: number;
  total: number;
  amountCents: number;
  dueDate: string;
  paidNow: boolean;
}

export function addDaysIso(baseDate: Date, days: number): string {
  const next = new Date(baseDate.getTime() + days * 86400 * 1000);
  const dd = String(next.getDate()).padStart(2, '0');
  const mm = String(next.getMonth() + 1).padStart(2, '0');
  const yyyy = next.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function computeInstallmentPlan(
  totalCents: number,
  mode: 'avista' | 'parcelado' | 'parcial' | 'pix',
  installmentsCount = 1,
  now = new Date(),
): InstallmentSlice[] {
  if (totalCents <= 0) {
    return [{ number: 1, total: 1, amountCents: 0, dueDate: addDaysIso(now, 0), paidNow: true }];
  }

  if (mode === 'parcial') {
    const first = Math.ceil(totalCents / 2);
    const second = totalCents - first;
    return [
      { number: 1, total: 2, amountCents: first, dueDate: addDaysIso(now, 0), paidNow: true },
      { number: 2, total: 2, amountCents: second, dueDate: addDaysIso(now, 30), paidNow: false },
    ];
  }

  if (mode === 'parcelado') {
    const count = Math.min(12, Math.max(2, Math.trunc(installmentsCount)));
    const base = Math.floor(totalCents / count);
    const remainder = totalCents - base * count;
    const slices: InstallmentSlice[] = [];
    for (let i = 1; i <= count; i += 1) {
      slices.push({
        number: i,
        total: count,
        amountCents: i === 1 ? base + remainder : base,
        dueDate: addDaysIso(now, (i - 1) * 30),
        paidNow: i === 1,
      });
    }
    return slices;
  }

  return [
    {
      number: 1,
      total: 1,
      amountCents: totalCents,
      dueDate: addDaysIso(now, 0),
      paidNow: true,
    },
  ];
}
