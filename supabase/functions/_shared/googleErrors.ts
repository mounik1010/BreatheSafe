export interface GoogleApiFailureClassification {
  status: 'unavailable_billing_or_key' | 'error';
  isBillingOrQuota: boolean;
  message: string;
}

/**
 * Classifies non-2xx Google Maps Platform responses into explicit billing/quota
 * unavailability vs transient HTTP error messages without fabricating data.
 */
export function classifyGoogleApiFailure(
  serviceName: string,
  httpStatus: number,
  responseText: string
): GoogleApiFailureClassification {
  const isBillingOrQuota =
    httpStatus === 403 ||
    httpStatus === 429 ||
    /billing|quota|permission/i.test(responseText);

  return {
    status: isBillingOrQuota ? 'unavailable_billing_or_key' : 'error',
    isBillingOrQuota,
    message: isBillingOrQuota
      ? `${serviceName} requires active billing or quota on the GCP project.`
      : `${serviceName} error (${httpStatus})`,
  };
}
