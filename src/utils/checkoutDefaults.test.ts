import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInitialCheckoutFormValues } from './checkoutDefaults';
import type { UserProfile } from '../types';
import type { DelhiveryPincodeCheckResult } from '../services/paymentAndLogisticsService';

test('guest checkout starts completely clean without fake sample customer data', () => {
  const values = buildInitialCheckoutFormValues(null, null);

  assert.equal(values.fullName, '');
  assert.equal(values.companyName, '');
  assert.equal(values.email, '');
  assert.equal(values.phone, '');
  assert.equal(values.street, '');
  assert.equal(values.city, '');
  assert.equal(values.state, '');
  assert.equal(values.pincode, '');
  assert.equal(values.isB2BInvoice, false);
  assert.equal(values.gstin, '');
  assert.equal(values.billingStreet, '');
  assert.equal(values.billingCity, '');
  assert.equal(values.billingState, '');
  assert.equal(values.billingPincode, '');
});

test('logged-in corporate user prefills verified profile, default address, and B2B GSTIN', () => {
  const user: UserProfile = {
    id: 'user_123',
    name: 'Priya Nair',
    companyName: 'Deccan Robotics Pvt Ltd',
    email: 'procurement@deccanrobotics.in',
    mobile: '9876543210',
    gstin: '36aabcd1234e1z5',
    role: 'Procurement Lead',
    isVerified: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    savedAddresses: [
      {
        id: 'addr_1',
        title: 'Headquarters',
        fullName: 'Priya Nair',
        phone: '+91 9876543210',
        street: 'Plot 14, HITEC City',
        city: 'Hyderabad',
        state: 'Telangana',
        pincode: '500081',
        isDefault: true,
        type: 'both',
      },
    ],
  };

  const values = buildInitialCheckoutFormValues(user, null);

  assert.equal(values.fullName, 'Priya Nair');
  assert.equal(values.companyName, 'Deccan Robotics Pvt Ltd');
  assert.equal(values.email, 'procurement@deccanrobotics.in');
  assert.equal(values.phone, '+91 9876543210');
  assert.equal(values.street, 'Plot 14, HITEC City');
  assert.equal(values.city, 'Hyderabad');
  assert.equal(values.state, 'Telangana');
  assert.equal(values.pincode, '500081');
  assert.equal(values.isB2BInvoice, true);
  assert.equal(values.gstin, '36AABCD1234E1Z5');
});

test('serviceable Delhivery pincode lookup prefills city, state, and pincode for guests without faking contact fields', () => {
  const savedPin: DelhiveryPincodeCheckResult = {
    success: true,
    pincode: '500090',
    serviceable: true,
    city: 'Hyderabad',
    state: 'Telangana',
    estimatedDays: '1-2 business days',
  };

  const values = buildInitialCheckoutFormValues(null, savedPin);

  assert.equal(values.fullName, '');
  assert.equal(values.phone, '');
  assert.equal(values.email, '');
  assert.equal(values.city, 'Hyderabad');
  assert.equal(values.state, 'Telangana');
  assert.equal(values.pincode, '500090');
  assert.equal(values.isB2BInvoice, false);
});

test('unserviceable Delhivery lookup does not prefill shipping location', () => {
  const unserviceablePin: DelhiveryPincodeCheckResult = {
    success: true,
    pincode: '999999',
    serviceable: false,
    city: 'Unknown',
    state: 'Unknown',
  };

  const values = buildInitialCheckoutFormValues(null, unserviceablePin);

  assert.equal(values.city, '');
  assert.equal(values.state, '');
  assert.equal(values.pincode, '');
});
