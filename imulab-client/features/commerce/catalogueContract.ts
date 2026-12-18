export type ApprovalEvidenceDraft = {
  recordId: string;
  version: string;
  approvedBy: string;
  approvedAt: string;
  sourceRecordId: string;
};

export type SupplierProductIdentityDraft = {
  productId: string;
  supplierId: string;
  supplierSku: string;
  variantId: string;
  catalogueRevision: string;
};

export type SupplierProductDraft = {
  identity: SupplierProductIdentityDraft;
  brand: "SiS";
  name: string;
  supplierApproval: ApprovalEvidenceDraft;
  price: {
    amountMinor: number;
    currency: "GBP";
    observedAt: string;
    expiresAt: string;
    sourceRecordId: string;
  };
  availability: {
    status: "in_stock" | "out_of_stock" | "unavailable";
    observedAt: string;
  };
  subscriptionEligibility:
    | { status: "unavailable"; policyVersion: null }
    | { status: "eligible" | "ineligible"; policyVersion: string };
  coBrand: null | {
    brand: "Nike";
    rightsApproval: ApprovalEvidenceDraft;
    authorisedIdentity: SupplierProductIdentityDraft;
    expiresAt: string;
  };
};

export type DisabledProductMappingDraft = {
  status: "disabled";
  productId: string;
  reason: "approved_product_and_clinical_input_required";
  rationale: null;
  dose: null;
  clinicalApproval: null;
};

export type ApprovedProductMappingDraft = {
  status: "approved";
  mappingId: string;
  mappingVersion: string;
  identity: SupplierProductIdentityDraft;
  trigger: {
    analyteKey: string;
    unit: string;
    interpretation: string;
    interpretationVersion: string;
  };
  rationale: string;
  dose: {
    instruction: string;
    sourceRecordId: string;
  };
  clinicalApproval: ApprovalEvidenceDraft;
};

export type SisCatalogueUnavailableReason =
  | "supplier_input_required"
  | "supplier_approval_required"
  | "price_stale"
  | "cobrand_permission_required";

export type SisCatalogueDraft = {
  contractVersion: "commerce-catalogue-draft-v1";
} & (
  | {
      status: "unavailable";
      reason: SisCatalogueUnavailableReason;
      products: readonly [];
    }
  | {
      status: "available";
      reason: null;
      products: readonly SupplierProductDraft[];
    }
);
