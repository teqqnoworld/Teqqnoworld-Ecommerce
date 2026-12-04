import type { UserProfile } from '../types';
import type { DelhiveryPincodeCheckResult } from '../services/paymentAndLogisticsService';

export interface InitialCheckoutFormValues {
  fullName: string;
  companyName: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  pincode: string;
  isB2BInvoice: boolean;
  gstin: string;
  billingStreet: string;
  billingCity: string;
  billingState: string;
  billingPincode: string;
}

/**
 * Computes clean initial checkout form values from authenticated profile data
 * and any user-verified Delhivery pincode lookup. Never injects hardcoded sample
 * customer identities, fake GSTINs, or placeholder Bengaluru addresses.
 */
export function buildInitialCheckoutFormValues(
  user?: UserProfile | null,
  savedDelhiveryPin?: DelhiveryPincodeCheckResult | null
): InitialCheckoutFormValues {
  const defaultAddress =
    user?.savedAddresses?.find((addr) => addr.isDefault) || user?.savedAddresses?.[0];

  const verifiedPin = savedDelhiveryPin?.serviceable ? savedDelhiveryPin : null;
  const cleanUserMobile = user?.mobile?.trim();
  const formattedPhone = cleanUserMobile
    ? cleanUserMobile.startsWith('+')
      ? cleanUserMobile
      : `+91 ${cleanUserMobile}`
    : '';
  const cleanGstin = user?.gstin?.trim().toUpperCase() || '';

  return {
    fullName: user?.name?.trim() || '',
    companyName: user?.companyName?.trim() || '',
    email: user?.email?.trim() || '',
    phone: formattedPhone,
    street: defaultAddress?.street?.trim() || '',
    city: verifiedPin?.city?.trim() || defaultAddress?.city?.trim() || '',
    state: verifiedPin?.state?.trim() || defaultAddress?.state?.trim() || '',
    pincode: verifiedPin?.pincode?.trim() || defaultAddress?.pincode?.trim() || '',
    isB2BInvoice: Boolean(cleanGstin),
    gstin: cleanGstin,
    billingStreet: '',
    billingCity: '',
    billingState: '',
    billingPincode: '',
  };
}
