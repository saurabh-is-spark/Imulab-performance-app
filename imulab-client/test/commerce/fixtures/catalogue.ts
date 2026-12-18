import type {
  ApprovedProductMappingDraft,
  DisabledProductMappingDraft,
  SisCatalogueDraft,
} from "../../../features/commerce/catalogueContract";

export const legacyProductIdentities = [
  { id: "esn-p1", brand: "ESN", name: "Designer Whey" },
  { id: "esn-p2", brand: "ESN", name: "Magnesium Bisglycinate Caps" },
  { id: "esn-p3", brand: "ESN", name: "Electrolytes Zero" },
  { id: "esn-p4", brand: "ESN", name: "Ultrapure Creatine Monohydrate" },
] as const;

export const approvedMappings: readonly ApprovedProductMappingDraft[] = [];

export const disabledMappings: readonly DisabledProductMappingDraft[] =
  legacyProductIdentities.map((product) => ({
    status: "disabled",
    productId: product.id,
    reason: "approved_product_and_clinical_input_required",
    rationale: null,
    dose: null,
    clinicalApproval: null,
  }));

export const sisCatalogueFixtures = [
  {
    contractVersion: "commerce-catalogue-draft-v1",
    status: "unavailable",
    reason: "supplier_input_required",
    products: [],
  },
  {
    contractVersion: "commerce-catalogue-draft-v1",
    status: "unavailable",
    reason: "supplier_approval_required",
    products: [],
  },
  {
    contractVersion: "commerce-catalogue-draft-v1",
    status: "unavailable",
    reason: "price_stale",
    products: [],
  },
  {
    contractVersion: "commerce-catalogue-draft-v1",
    status: "unavailable",
    reason: "cobrand_permission_required",
    products: [],
  },
] as const satisfies readonly SisCatalogueDraft[];

export const abnormalMarkerNames = [
  "Vitamin D", "Ferritin", "Folate", "B12", "Iron", "Thyroid", "T3", "T4", "TSH",
  "Cholesterol", "LDL", "HDL", "Triglycerides", "hsCRP", "CRP", "eGFR", "Creatinine", "Urea",
  "CK", "Haemoglobin", "RBC", "Testosterone", "DHEA", "AST", "ALT", "ALP", "Protein", "Globulin",
  "Magnesium", "Unmapped synthetic marker",
] as const;
