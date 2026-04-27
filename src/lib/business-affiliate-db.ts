import * as fileAdapter from './db/file-adapter';
import type { BusinessAffiliateProfile, BusinessReferral, BusinessCommission } from '@/types/affiliate';

export async function getBusinessAffiliateProfile(businessId: string): Promise<BusinessAffiliateProfile | undefined> {
  return fileAdapter.getBusinessAffiliateProfile(businessId);
}

export async function getBusinessAffiliateProfileByCode(code: string): Promise<BusinessAffiliateProfile | undefined> {
  return fileAdapter.getBusinessAffiliateProfileByCode(code);
}

export async function saveBusinessAffiliateProfile(profile: BusinessAffiliateProfile): Promise<void> {
  return fileAdapter.saveBusinessAffiliateProfile(profile);
}

export async function getBusinessReferrals(affiliateBusinessId: string): Promise<BusinessReferral[]> {
  return fileAdapter.getBusinessReferrals(affiliateBusinessId);
}

export async function getBusinessReferralByReferredBusiness(referredBusinessId: string): Promise<BusinessReferral | undefined> {
  return fileAdapter.getBusinessReferralByReferredBusiness(referredBusinessId);
}

export async function saveBusinessReferral(referral: BusinessReferral): Promise<void> {
  return fileAdapter.saveBusinessReferral(referral);
}

export async function getBusinessCommissions(affiliateBusinessId: string): Promise<BusinessCommission[]> {
  return fileAdapter.getBusinessCommissions(affiliateBusinessId);
}

export async function saveBusinessCommission(commission: BusinessCommission): Promise<void> {
  return fileAdapter.saveBusinessCommission(commission);
}
