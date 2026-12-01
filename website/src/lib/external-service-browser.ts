import storage from "../data/storage-config.json";
import infrastructure from "../data/infrastructure-config.json";
import privacy from "../data/privacy-config.json";

import {
  authorizeExternalService,
  evaluateExternalServices
} from "./external-service-consent";

import type {
  ExternalServicePolicy
} from "./external-service-consent";

import {
  getConsentController
} from "./cookie-consent-controller";

function getPolicy(): ExternalServicePolicy {

  const services = storage.externalServices;
  const authorization =
    storage.externalServiceAuthorization;

  return {
    productionActivationApproved:
      authorization.productionActivationApproved === true &&
      authorization.runtimeNetworkAuditCompleted === true &&
      authorization.providerWithdrawalStrategiesVerified === true &&
      storage.runtimeAuditCompleted === true &&
      privacy.consent.enabled === true &&
      privacy.legalReviewCompleted === true &&
      privacy.publication.privacyPolicyApproved === true &&
      privacy.publication.cookiePolicyApproved === true,

    services: {
      metaPixel: {
        ...services.metaPixel,
        category: "marketing",
        enabled:
          services.metaPixel.enabled === true &&
          services.metaPixel.category === "marketing" &&
          infrastructure.advertising.meta.enabled === true &&
          privacy.tracking.advertising.enabled === true &&
          privacy.tracking.advertising.providers.meta.enabled === true
      },

      googleAds: {
        ...services.googleAds,
        category: "marketing",
        enabled:
          services.googleAds.enabled === true &&
          services.googleAds.category === "marketing" &&
          infrastructure.advertising.googleAds.enabled === true &&
          privacy.tracking.advertising.enabled === true &&
          privacy.tracking.advertising.providers.googleAds.enabled === true
      },

      googleMaps: {
        ...services.googleMaps,
        category: "externalMedia",
        enabled:
          services.googleMaps.enabled === true &&
          services.googleMaps.category === "externalMedia" &&
          infrastructure.maps.enabled === true &&
          privacy.tracking.maps.enabled === true
      }
    }
  };
}

export function canActivateExternalService(
  service: string
) {
  return authorizeExternalService(
    service,
    getPolicy(),
    getConsentController()
  );
}

export function getExternalServiceStatuses() {
  return evaluateExternalServices(
    getPolicy(),
    getConsentController()
  );
}
