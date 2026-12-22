import { Router } from 'express';
import { GstLookup } from '../models.js';
import { asyncHandler, HttpError } from '../http.js';
import { requireAuth, requirePendingRegistration } from '../middleware.js';
import { validate, gstLookupSchema } from '../validate.js';
import { assertGstin } from '../gstin.js';
import { publicLookup } from '../authHelpers.js';

const router = Router();

router.use(requireAuth, requirePendingRegistration);

router.post('/captcha', asyncHandler(async (req, res) => {
  const captcha = await req.gst.createCaptchaSession();
  res.json(captcha);
}));

router.post('/lookup', validate(gstLookupSchema), asyncHandler(async (req, res) => {
  const gstin = assertGstin(req.valid.body.gstin);
  const taxpayer = await req.gst.lookupTaxpayer(req.valid.body.sessionId, gstin, req.valid.body.captcha);
  await GstLookup.updateMany({ userId: req.user._id, consumed: false }, { consumed: true });
  const lookup = await GstLookup.create({
    userId: req.user._id,
    gstin: taxpayer.gstin,
    legalName: taxpayer.legalName,
    tradeName: taxpayer.tradeName,
    address: taxpayer.address,
    gstStatus: taxpayer.gstStatus,
    constitution: taxpayer.constitution,
    taxpayerType: taxpayer.taxpayerType,
    registrationDate: taxpayer.registrationDate,
    natureOfBusiness: taxpayer.natureOfBusiness,
    stateJurisdiction: taxpayer.stateJurisdiction,
    centralJurisdiction: taxpayer.centralJurisdiction,
    verificationSource: taxpayer.verificationSource,
    retrievedAt: new Date(taxpayer.retrievedAt),
    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
  });
  res.json({ lookup: publicLookup(lookup) });
}));

router.delete('/lookups/:id', asyncHandler(async (req, res) => {
  const lookup = await GstLookup.findOne({ _id: req.params.id, userId: req.user._id, consumed: false });
  if (!lookup) throw new HttpError(404, 'That taxpayer review was not found.', 'not_found');
  lookup.consumed = true;
  await lookup.save();
  res.json({ ok: true });
}));

export default router;
