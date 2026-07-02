import { getSheets, getSheetId } from '../lib/sheets-client.js';
import { SHEET_TAB_NAME } from '../lib/constants.js';

export default async function handler(req, res) {
  const envCheck = {
    GOOGLE_SERVICE_ACCOUNT_EMAIL: Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL),
    GOOGLE_PRIVATE_KEY: Boolean(process.env.GOOGLE_PRIVATE_KEY),
    GOOGLE_SHEET_ID: Boolean(process.env.GOOGLE_SHEET_ID),
  };

  if (!envCheck.GOOGLE_SERVICE_ACCOUNT_EMAIL || !envCheck.GOOGLE_PRIVATE_KEY || !envCheck.GOOGLE_SHEET_ID) {
    return res.status(500).json({ ok: false, env: envCheck, error: 'Faltan variables de entorno' });
  }

  try {
    const sheets = getSheets();
    const spreadsheetId = getSheetId();
    const meta = await sheets.spreadsheets.get({ spreadsheetId, fields: 'properties.title,sheets.properties.title' });
    const tabTitles = (meta.data.sheets || []).map((s) => s.properties.title);
    const hasTab = tabTitles.includes(SHEET_TAB_NAME);

    return res.status(200).json({
      ok: hasTab,
      env: envCheck,
      spreadsheet_title: meta.data.properties?.title,
      tabs_found: tabTitles,
      expected_tab: SHEET_TAB_NAME,
      tab_found: hasTab,
    });
  } catch (err) {
    console.error('health check error', err);
    return res.status(500).json({ ok: false, env: envCheck, error: err.message });
  }
}
