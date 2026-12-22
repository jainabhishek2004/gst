import { Router } from 'express';
import { Company, GstLookup } from '../models.js';
import { asyncHandler, HttpError } from '../http.js';
import { requireAuth, requireCompany, requirePendingRegistration } from '../middleware.js';
import { validate, confirmSchema } from '../validate.js';
import { publicCompany, publicUser } from '../authHelpers.js';

const router = Router();

router.post('/', requireAuth, requirePendingRegistration, validate(confirmSchema), asyncHandler(async (req, res) => {
  const lookup = await GstLookup.findOne({
    _id: req.valid.body.lookupId,
    userId: req.user._id,
    consumed: false,
    expiresAt: { $gt: new Date() },
  });
  if (!lookup) {
    throw new HttpError(400, 'This taxpayer review has expired. Look the GSTIN up again.', 'lookup_expired');
  }
  if (!lookup.legalName && !lookup.tradeName) {
    throw new HttpError(400, 'The GST portal did not return a business name for this GSTIN.', 'lookup_incomplete');
  }
  let company;
  try {
    company = await Company.create({
      gstin: lookup.gstin,
      legalName: lookup.legalName,
      tradeName: lookup.tradeName,
      address: lookup.address,
      gstStatus: lookup.gstStatus,
      constitution: lookup.constitution,
      taxpayerType: lookup.taxpayerType,
      registrationDate: lookup.registrationDate,
      natureOfBusiness: lookup.natureOfBusiness,
      stateJurisdiction: lookup.stateJurisdiction,
      centralJurisdiction: lookup.centralJurisdiction,
      verificationSource: lookup.verificationSource,
      verifiedAt: lookup.retrievedAt,
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new HttpError(409, 'This GSTIN is already registered. Ask a company admin for an invite.', 'duplicate_gstin');
    }
    throw error;
  }
  req.user.companyId = company._id;
  req.user.role = 'company_admin';
  req.user.registrationPending = false;
  await req.user.save();
  lookup.consumed = true;
  await lookup.save();
  res.status(201).json({ company: publicCompany(company), user: publicUser(req.user) });
}));

router.get('/current', requireAuth, requireCompany, asyncHandler(async (req, res) => {
  const company = await Company.findById(req.user.companyId);
  if (!company) throw new HttpError(404, 'Company not found.', 'not_found');
  res.json({ company: publicCompany(company) });
}));

export default router;
