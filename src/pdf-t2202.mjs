// Pure-JS vector T2202 Bilingual Reference Copy PDF generator (US Letter 612x792pt).
// Supports single-student and multi-student batch pagination with WinAnsi French diacritics.

import { assemblePdf } from './pdf-t2202-primitives.mjs';
import { drawT2202Page } from './pdf-t2202-blocks.mjs';

export function generateT2202ReferencePdf(slipsInput, { summary = null, t619 = null, isThirdParty = false, revealSin = false } = {}) {
  const slips = Array.isArray(slipsInput) ? slipsInput : (slipsInput ? [slipsInput] : []);
  if (slips.length === 0) {
    throw new Error('At least one validated T2202Slip record is required to generate a Reference PDF.');
  }

  const totalPages = slips.length;
  const streams = slips.map((slip, idx) => {
    const cmds = [];
    drawT2202Page(cmds, {
      slip,
      summary,
      t619,
      isThirdParty,
      revealSin,
      pageNum: idx + 1,
      totalPages
    });
    return cmds.join('\n');
  });

  const bytes = assemblePdf(streams);
  return {
    bytes,
    pageCount: totalPages,
    slipCount: slips.length
  };
}
