import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: Number(process.env.PORT || 4000),
  mytime: {
    baseUrl: (process.env.MYTIME_BASE_URL || 'https://partners-api.mytime.com/api').replace(/\/+$/, ''),
    apiKey: process.env.MYTIME_API_KEY || '',
    subdomain: process.env.MYTIME_SUBDOMAIN || 'laybare',
  },
  qne: {
    baseUrl: (process.env.QNE_BASE_URL || 'https://openapi.account.qne.cloud').replace(/\/+$/, ''),
    apiKey: process.env.QNE_API_KEY || '',
    bearerToken: process.env.QNE_BEARER_TOKEN || '',
  },
};
