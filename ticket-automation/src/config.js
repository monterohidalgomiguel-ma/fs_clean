import 'dotenv/config';

const required = (key) => {
  const v = process.env[key];
  if (!v) throw new Error(`Falta variable de entorno: ${key}`);
  return v;
};

const optional = (key, def = null) => process.env[key] ?? def;

export const config = {
  port: parseInt(optional('PORT', '3000'), 10),
  nodeEnv: optional('NODE_ENV', 'development'),
  openai: {
    apiKey: required('OPENAI_API_KEY'),
  },
  google: {
    sheetsId: required('GOOGLE_SHEETS_ID'),
    tabName: optional('GOOGLE_SHEETS_TAB_NAME', 'Tickets'),
    credentialsPath: optional('GOOGLE_APPLICATION_CREDENTIALS', './credentials.json'),
  },
  twilio: {
    accountSid: optional('TWILIO_ACCOUNT_SID'),
    authToken: optional('TWILIO_AUTH_TOKEN'),
    webhookSecret: optional('TWILIO_WEBHOOK_SECRET'),
  },
  apiKeyProcess: optional('API_KEY_PROCESS'),
};
