import CompanyLogoService from '../../files/services/companyLogoService.js';
import { sendSuccess, sendError } from '../../../http/responses.js';

const LOGO_INPUT_ERRORS = new Set([
  'Missing dataUrl',
  'Invalid dataUrl (expected a base64 image)',
  'Empty image data',
  'Logo too large (max 2 MB)',
]);

export async function uploadLogo(req, res) {
  try {
    if (!req.auth.companyId) {
      return sendError(res, 403, 'Company context required', { code: 'COMPANY_SCOPE_REQUIRED' });
    }
    const { logoUrl } = await CompanyLogoService.saveLogo(req.auth.companyId, req.body?.dataUrl);
    sendSuccess(res, { logoUrl });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upload failed';
    const status = LOGO_INPUT_ERRORS.has(message) ? 400 : 500;
    sendError(res, status, message, {
      code: status === 400 ? 'VALIDATION_ERROR' : 'INTERNAL_ERROR',
    });
  }
}

export async function removeLogo(req, res) {
  try {
    if (!req.auth.companyId) {
      return sendError(res, 403, 'Company context required', { code: 'COMPANY_SCOPE_REQUIRED' });
    }
    await CompanyLogoService.removeLogo(req.auth.companyId);
    sendSuccess(res);
  } catch (err) {
    sendError(res, 500, err instanceof Error ? err.message : 'Remove failed', {
      code: 'INTERNAL_ERROR',
    });
  }
}
