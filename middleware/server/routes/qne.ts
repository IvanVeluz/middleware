import { Router } from 'express';
import { config } from '../config.js';
import { getMyTimeLocations } from '../services/mytimeSales.js';
import {
  connectQneWithApiKey,
  ensureQneSession,
  getQneSessionStatus,
  loginQne,
  pingQne,
  requestQne,
} from '../services/qne.js';
import { buildCashSaleDryRun } from '../services/qneDryRun.js';
import { getQneBaseLookups } from '../services/qneLookups.js';
import {
  autoMatchLocationProjects,
  loadQneMappingConfig,
  saveQneMappingConfig,
} from '../services/qneMappingStore.js';

export const qneRouter = Router();

qneRouter.get('/config', async (_req, res) => {
  let errorMsg: string | undefined;
  if (config.qne.apiKey.trim()) {
    try {
      await ensureQneSession(false);
    } catch (error) {
      errorMsg = error instanceof Error ? error.message : 'Auto-login failed';
    }
  }

  res.json({
    ...getQneSessionStatus(),
    hasBearerToken: Boolean(config.qne.bearerToken) || getQneSessionStatus().authenticated,
    ...(errorMsg ? { error: errorMsg } : {}),
  });
});

qneRouter.post('/ping', async (req, res) => {
  try {
    const { baseUrl } = req.body ?? {};
    const result = await pingQne(baseUrl);
    res.json(result);
  } catch (error) {
    res.status(502).json({
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      error: error instanceof Error ? error.message : 'Failed to ping QNE API',
    });
  }
});

qneRouter.post('/connect', async (req, res) => {
  try {
    const { apiKey, baseUrl } = req.body ?? {};
    if (!apiKey && !config.qne.apiKey) {
      res.status(400).json({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        error: 'Provide a QNE My Apps API key (GUID).',
      });
      return;
    }
    const result = await connectQneWithApiKey(apiKey, baseUrl);
    res.json(result);
  } catch (error) {
    res.status(502).json({
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      error: error instanceof Error ? error.message : 'Failed to connect to QNE API',
    });
  }
});

qneRouter.post('/login', async (req, res) => {
  try {
    const { baseUrl, email, password, dbCode } = req.body ?? {};
    const payload: Record<string, unknown> = { email, password };
    if (dbCode) payload.dbCode = dbCode;
    const result = await loginQne(payload, baseUrl);
    res.json(result);
  } catch (error) {
    res.status(502).json({
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      error: error instanceof Error ? error.message : 'Failed to authenticate with QNE',
    });
  }
});

qneRouter.post('/test', async (req, res) => {
  try {
    const {
      baseUrl,
      bearerToken,
      path = '/api/CompanyProfile',
      query,
    } = req.body ?? {};

    // Read-only guard: API Tester only executes GET requests against live QNE
    const result = await requestQne({
      baseUrl,
      bearerToken,
      method: 'GET',
      path,
      query,
    });

    res.json({
      ...result,
      session: getQneSessionStatus(),
    });
  } catch (error) {
    res.status(502).json({
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      error: error instanceof Error ? error.message : 'Failed to reach QNE API',
    });
  }
});

qneRouter.get('/dry-run/mappings', async (req, res) => {
  try {
    const refresh = req.query.refresh === 'true';
    const [{ list: locations }, lookups, saved] = await Promise.all([
      getMyTimeLocations(refresh),
      getQneBaseLookups(refresh),
      loadQneMappingConfig(),
    ]);

    const mergedLocationToProject = autoMatchLocationProjects(
      locations,
      lookups.projects,
      saved.locationToProject
    );

    res.json({
      ok: true,
      mytimeLocations: locations,
      qneProjects: lookups.projects,
      qneBankAccounts: lookups.bankAccounts,
      qneTaxCodes: lookups.taxCodes,
      customer: {
        id: lookups.customerId,
        code: lookups.customerCode,
        name: lookups.customerName,
      },
      mappings: {
        ...saved,
        locationToProject: mergedLocationToProject,
      },
    });
  } catch (error) {
    res.status(502).json({
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to load QNE mappings',
    });
  }
});

qneRouter.put('/dry-run/mappings', async (req, res) => {
  try {
    const updated = await saveQneMappingConfig(req.body ?? {});
    res.json({ ok: true, mappings: updated });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to save QNE mappings',
    });
  }
});

qneRouter.post('/dry-run/preview', async (req, res) => {
  try {
    const body = req.body ?? {};
    const result = await buildCashSaleDryRun({
      grouping: body.grouping === 'per-ticket' ? 'per-ticket' : 'daily-branch',
      serviceMode: body.serviceMode === 'consolidated' ? 'consolidated' : 'itemized',
      discountMode: body.discountMode === 'item-discount' ? 'item-discount' : 'separate-line',
      locationId: body.locationId ? Number(body.locationId) : null,
      dateFilter: typeof body.dateFilter === 'string' ? body.dateFilter.trim() : '',
      scanPages: Number(body.scanPages || 2),
      perPage: Number(body.perPage || 20),
    });
    res.json(result);
  } catch (error) {
    res.status(502).json({
      ok: false,
      dryRun: true,
      wroteToQne: false,
      error: error instanceof Error ? error.message : 'Failed to generate dry-run preview',
    });
  }
});
