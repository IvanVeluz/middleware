import { Router } from 'express';
import { config } from '../config.js';
import { requestMyTime } from '../services/mytime.js';
import {
  flattenTicketsToSalesRows,
  getMyTimeEmployees,
  getMyTimeLocations,
  type RawTicket,
  type SalesItemKind,
} from '../services/mytimeSales.js';
import { SERVICE_CATALOG } from '../services/serviceCatalog.js';

export const mytimeRouter = Router();

mytimeRouter.get('/services/catalog', (_req, res) => {
  res.json({
    ok: true,
    count: SERVICE_CATALOG.length,
    catalog: SERVICE_CATALOG,
  });
});

mytimeRouter.get('/config', (_req, res) => {
  res.json({
    baseUrl: config.mytime.baseUrl,
    subdomain: config.mytime.subdomain,
    hasApiKey: Boolean(config.mytime.apiKey),
    maskedApiKey: config.mytime.apiKey
      ? `${config.mytime.apiKey.slice(0, 6)}...${config.mytime.apiKey.slice(-4)}`
      : '',
  });
});

mytimeRouter.get('/locations', async (req, res) => {
  try {
    const refresh = req.query.refresh === 'true';
    const { list } = await getMyTimeLocations(refresh);
    res.json({ ok: true, count: list.length, locations: list });
  } catch (error) {
    res.status(502).json({
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to load MyTime locations',
    });
  }
});

mytimeRouter.get('/tickets/sales', async (req, res) => {
  try {
    const rawKind = typeof req.query.kind === 'string' ? req.query.kind.toLowerCase() : 'all';
    const kind: SalesItemKind =
      rawKind === 'products' || rawKind === 'services' ? rawKind : 'all';

    const page = Math.max(1, Number(req.query.page || 1));
    const perPage = Math.min(20, Math.max(1, Number(req.query.per_page || 20)));
    const defaultScan = kind === 'products' ? 3 : 1;
    const scanPages = Math.min(5, Math.max(1, Number(req.query.scan_pages || defaultScan)));

    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const locationId =
      typeof req.query.location_id === 'string' ? req.query.location_id.trim() : '';
    const startDate =
      typeof req.query.start_date === 'string' ? req.query.start_date.trim() : '';
    const endDate =
      typeof req.query.end_date === 'string' ? req.query.end_date.trim() : '';

    const buildQuery = (p: number): Record<string, string> => {
      const q: Record<string, string> = {
        page: String(p),
        per_page: String(perPage),
      };
      if (status) q.status = status;
      if (locationId) q.location_id = locationId;
      if (startDate) q.start_date = startDate;
      if (endDate) q.end_date = endDate;
      return q;
    };

    const startPage = (page - 1) * scanPages + 1;
    const pageNumbers = Array.from({ length: scanPages }, (_, i) => startPage + i);

    const start = performance.now();
    const [{ map: locationMap }, { map: employeeMap }, ...ticketResponses] = await Promise.all([
      getMyTimeLocations(),
      getMyTimeEmployees(),
      ...pageNumbers.map((p) => requestMyTime({ path: '/tickets', query: buildQuery(p) })),
    ]);
    const latencyMs = Math.round(performance.now() - start);

    const firstFailure = ticketResponses.find((r) => !r.ok);
    if (firstFailure) {
      res.status(firstFailure.status || 502).json({
        ok: false,
        status: firstFailure.status,
        statusText: firstFailure.statusText,
        latencyMs,
        url: firstFailure.url,
        data: firstFailure.data,
      });
      return;
    }

    let totalTickets = 0;
    const allTickets: RawTicket[] = [];
    for (const r of ticketResponses) {
      const payload = r.data as { tickets?: RawTicket[]; count?: number };
      if (typeof payload?.count === 'number' && payload.count > totalTickets) {
        totalTickets = payload.count;
      }
      if (Array.isArray(payload?.tickets)) {
        allTickets.push(...payload.tickets);
      }
    }

    const rows = flattenTicketsToSalesRows(allTickets, locationMap, employeeMap, kind);
    const uniqueTickets = new Set(rows.map((r) => r.ticketId)).size;

    const totals = rows.reduce(
      (acc, r) => ({
        qtySold: acc.qtySold + r.qtySold,
        revenue: Math.round((acc.revenue + r.revenue) * 100) / 100,
        prepaids: Math.round((acc.prepaids + r.prepaids) * 100) / 100,
        discounts: Math.round((acc.discounts + r.discounts) * 100) / 100,
        refunds: Math.round((acc.refunds + r.refunds) * 100) / 100,
        netRevenue: Math.round((acc.netRevenue + r.netRevenue) * 100) / 100,
        totalCost: Math.round((acc.totalCost + r.totalCost) * 100) / 100,
        profit: Math.round((acc.profit + r.profit) * 100) / 100,
        salesTax: Math.round((acc.salesTax + r.salesTax) * 100) / 100,
        refundedTax: Math.round((acc.refundedTax + r.refundedTax) * 100) / 100,
      }),
      {
        qtySold: 0,
        revenue: 0,
        prepaids: 0,
        discounts: 0,
        refunds: 0,
        netRevenue: 0,
        totalCost: 0,
        profit: 0,
        salesTax: 0,
        refundedTax: 0,
      }
    );

    const avgUnitPrice =
      totals.qtySold > 0 ? Math.round((totals.revenue / totals.qtySold) * 100) / 100 : 0;
    const totalMarginPct =
      totals.netRevenue > 0
        ? Math.round((totals.profit / totals.netRevenue) * 10000) / 100
        : 0;

    res.json({
      ok: true,
      status: 200,
      kind,
      latencyMs,
      url: ticketResponses[0]?.url,
      page,
      perPage,
      scanPages,
      totalTickets: totalTickets || allTickets.length,
      ticketsReturned: allTickets.length,
      uniqueTickets,
      rowCount: rows.length,
      totals: {
        ...totals,
        avgUnitPrice,
        marginPct: totalMarginPct,
      },
      rows,
    });
  } catch (error) {
    res.status(502).json({
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      error: error instanceof Error ? error.message : 'Failed to fetch MyTime ticket sales',
    });
  }
});

mytimeRouter.post('/test', async (req, res) => {
  try {
    const {
      baseUrl,
      apiKey,
      subdomain,
      method = 'GET',
      path = '/tickets',
      query,
      extraHeaders,
      body,
    } = req.body ?? {};

    const result = await requestMyTime({
      baseUrl,
      apiKey: apiKey || undefined,
      subdomain: subdomain || undefined,
      method,
      path,
      query,
      extraHeaders,
      body,
    });

    res.json(result);
  } catch (error) {
    res.status(502).json({
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      error: error instanceof Error ? error.message : 'Failed to reach MyTime API',
    });
  }
});
