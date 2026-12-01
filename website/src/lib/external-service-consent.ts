export type ExternalService =
  | "metaPixel"
  | "googleAds"
  | "googleMaps";

export type ExternalConsentCategory =
  | "marketing"
  | "externalMedia";

export interface ExternalServiceConfig {
  category: ExternalConsentCategory;
  enabled: boolean;
  consentRequired: boolean;
  storageInventoryVerified: boolean;
}

export interface ExternalServicePolicy {
  productionActivationApproved: boolean;
  services: Record<
    ExternalService,
    ExternalServiceConfig
  >;
}

export interface ConsentAuthority {
  isAllowed(
    category: ExternalConsentCategory
  ): boolean;
}

export type AuthorizationReason =
  | "authorized"
  | "unknown-service"
  | "service-disabled"
  | "activation-not-approved"
  | "invalid-configuration"
  | "storage-inventory-unverified"
  | "consent-required"
  | "consent-check-failed";

export interface AuthorizationResult {
  service: string;
  allowed: boolean;
  category: ExternalConsentCategory | null;
  reason: AuthorizationReason;
}

const SERVICE_CATEGORIES = {
  metaPixel: "marketing",
  googleAds: "marketing",
  googleMaps: "externalMedia"
} as const;

export function authorizeExternalService(
  service: string,
  policy: ExternalServicePolicy,
  consent: ConsentAuthority
): AuthorizationResult {

  function deny(
    reason: AuthorizationReason,
    category: ExternalConsentCategory | null = null
  ): AuthorizationResult {
    return {
      service,
      allowed: false,
      category,
      reason
    };
  }

  if (
    !Object.prototype.hasOwnProperty.call(
      SERVICE_CATEGORIES,
      service
    )
  ) {
    return deny("unknown-service");
  }

  const id = service as ExternalService;
  const category = SERVICE_CATEGORIES[id];
  const config = policy?.services?.[id];

  if (
    !config ||
    config.category !== category ||
    config.consentRequired !== true ||
    typeof config.enabled !== "boolean" ||
    typeof config.storageInventoryVerified !== "boolean"
  ) {
    return deny("invalid-configuration", category);
  }

  if (config.enabled !== true) {
    return deny("service-disabled", category);
  }

  if (policy.productionActivationApproved !== true) {
    return deny("activation-not-approved", category);
  }

  if (config.storageInventoryVerified !== true) {
    return deny(
      "storage-inventory-unverified",
      category
    );
  }

  try {
    if (consent.isAllowed(category) !== true) {
      return deny("consent-required", category);
    }
  } catch {
    return deny("consent-check-failed", category);
  }

  return {
    service,
    allowed: true,
    category,
    reason: "authorized"
  };
}

export function evaluateExternalServices(
  policy: ExternalServicePolicy,
  consent: ConsentAuthority
): Record<ExternalService, AuthorizationResult> {

  return {
    metaPixel: authorizeExternalService(
      "metaPixel", policy, consent
    ),
    googleAds: authorizeExternalService(
      "googleAds", policy, consent
    ),
    googleMaps: authorizeExternalService(
      "googleMaps", policy, consent
    )
  };
}
