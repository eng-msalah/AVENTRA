import fs from 'node:fs';
import path from 'node:path';
import Company from '../../companies/models/Company.js';
import { companyDir, decodeImageDataUrl, newHexId, uploadPath } from './fileStorage.js';

/**
 * Company branding data operations — logo upload / removal.
 *
 * Extracted from `routes/company.js`; owns the file-system writes plus the
 * Company document update so the route handler only performs transport and
 * validation. Behaviour is unchanged from the original inline implementation.
 */

const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

export class CompanyLogoService {
  /**
   * Validates the base64 image dataUrl and returns its decoded buffer.
   * Throws an Error with a caller-facing message on invalid input.
   */
  static decodeLogoDataUrl(dataUrl) {
    return decodeImageDataUrl(dataUrl, {
      maxBytes: MAX_LOGO_BYTES,
      tooLargeMessage: 'Logo too large (max 2 MB)',
    });
  }

  /** Stores the logo file and persists the URL on the Company document. */
  static async saveLogo(companyId, dataUrl) {
    const { buffer } = CompanyLogoService.decodeLogoDataUrl(dataUrl);

    // Determine extension from the mime type in the dataUrl.
    const mimeMatch = /^data:image\/([a-zA-Z0-9.+-]+);/.exec(dataUrl);
    const mimeExt = mimeMatch?.[1]?.toLowerCase() || 'png';
    const extMap = { jpeg: 'jpg', jpg: 'jpg', png: 'png', gif: 'gif', webp: 'webp', svg: 'svg+xml' };
    const ext = extMap[mimeExt] || 'png';

    const logoDir = path.join(companyDir(companyId), 'logo');
    fs.mkdirSync(logoDir, { recursive: true });

    // Remove any previous logo file in this directory.
    for (const f of fs.readdirSync(logoDir)) {
      fs.unlinkSync(path.join(logoDir, f));
    }

    // Timestamped filename: a fresh URL on every upload busts the browser
    // cache across all clients (header/sidebar/report logos), so a *changed*
    // logo never shows a stale image. Old files are removed below.
    const filename = `${Date.now()}-${newHexId().slice(0, 8)}.${ext}`;
    fs.writeFileSync(path.join(logoDir, filename), buffer);

    const logoUrl = uploadPath(companyId, 'logo', filename);

    // Persist on the Company document so it ships with every login response.
    await Company.findByIdAndUpdate(companyId, {
      $set: { logoUrl, updatedAt: new Date().toISOString() },
    }, { runValidators: true });

    return { logoUrl };
  }

  /** Removes the company's logo files and clears the stored URL. */
  static async removeLogo(companyId) {
    const logoDir = path.join(companyDir(companyId), 'logo');
    if (fs.existsSync(logoDir)) {
      for (const f of fs.readdirSync(logoDir)) {
        fs.unlinkSync(path.join(logoDir, f));
      }
      fs.rmdirSync(logoDir);
    }

    await Company.findByIdAndUpdate(companyId, {
      $set: { logoUrl: '', updatedAt: new Date().toISOString() },
    }, { runValidators: true });
  }
}

export default CompanyLogoService;
