import { describe, expect, it } from "vitest";
import { extractCompanyName, extractPersonName, findLineItems, toImageUrls } from "./fieldExtract.js";

// Trimmed from a real GET /comprehensive/product/{buyerRateContractId} body.
// The point of this fixture is the image fields: `materialImage` is the
// product photo, while brand/category art sits alongside it under similar
// names and must never be mistaken for it.
const product = {
  buyerRateContractId: 821671,
  materialId: 227096,
  companyERPCode: "MS111126X005",
  productName: "BOX FILE",
  materialImage: ["https://procmart-tech.s3.ap-south-1.amazonaws.com/materialThirdPartyImages/227096.jpg"],
  thumbnailImage: null,
  brandLogo: "https://procmart-tech.s3.ap-south-1.amazonaws.com/brand-logos/a17d612768f4485a9356f7999b506f1d.png",
  brandBanner: "https://procmart-tech.s3.ap-south-1.amazonaws.com/product-banners/Generic-2.png",
  categoryThumbnail: "https://procmart-tech.s3.ap-south-1.amazonaws.com/category-thumbnails/a3c7742c.png",
  subCategoryThumbnail: "https://procmart-tech.s3.ap-south-1.amazonaws.com/materialMasterImages/ci_Office_Tray.jpeg",
  childCategoryThumbnail: "https://procmart-tech.s3.ap-south-1.amazonaws.com/materialMasterImages/ci_Office.jpeg",
};

describe("toImageUrls", () => {
  it("reads the product photo from materialImage", () => {
    expect(toImageUrls(product)).toEqual([
      "https://procmart-tech.s3.ap-south-1.amazonaws.com/materialThirdPartyImages/227096.jpg",
    ]);
  });

  it("never falls back to brand or category artwork", () => {
    const { materialImage, ...withoutProductPhoto } = product;
    expect(toImageUrls(withoutProductPhoto)).toEqual([]);
  });

  it("accepts a bare string as well as an array", () => {
    expect(toImageUrls({ image: "https://cdn.example.com/a.jpg" })).toEqual(["https://cdn.example.com/a.jpg"]);
  });

  it("accepts objects that wrap the url", () => {
    expect(toImageUrls({ images: [{ url: "https://cdn.example.com/b.jpg" }] })).toEqual([
      "https://cdn.example.com/b.jpg",
    ]);
  });

  it("absolutizes a bucket-relative path against the media base", () => {
    expect(toImageUrls({ materialImage: ["/materialImages/1.jpg"] })).toEqual([
      "https://ai.procmart.com/materialImages/1.jpg",
    ]);
  });

  it("returns nothing when the item carries no image at all", () => {
    expect(toImageUrls({ materialImage: [], image: null })).toEqual([]);
  });
});

describe("findLineItems", () => {
  const line = (erpCode: string) => ({ companyERPCode: erpCode, materialId: 1, qty: 5 });

  it("reads line items from the conventional products key", () => {
    const result = findLineItems({ products: [line("A"), line("B")] });
    expect(result.key).toBe("products");
    expect(result.rows).toHaveLength(2);
  });

  it("prefers the longer list when another key carries more lines", () => {
    // The reported bug: `products` held a partial list while the full set of
    // lines sat under a different key, so only the short list rendered.
    const result = findLineItems({
      products: [line("A"), line("B")],
      poItemDetails: [line("A"), line("B"), line("C"), line("D"), line("E")],
    });
    expect(result.rows).toHaveLength(5);
  });

  it("finds line items under an unconventional key", () => {
    const result = findLineItems({ somethingElse: [line("A"), line("B"), line("C")] });
    expect(result.key).toBe("somethingElse");
    expect(result.rows).toHaveLength(3);
  });

  it("ignores arrays that are not line items", () => {
    const result = findLineItems({
      approvals: [{ approverId: 1, approvedAt: "x" }, { approverId: 2, approvedAt: "y" }],
      products: [line("A")],
    });
    expect(result.key).toBe("products");
    expect(result.rows).toHaveLength(1);
  });

  it("returns nothing when there are no line-item arrays at all", () => {
    expect(findLineItems({ poNumber: "DOC-1", approvals: [] }).rows).toEqual([]);
  });
});

describe("extractPersonName", () => {
  it("prefers an explicit full name", () => {
    expect(extractPersonName({ name: "Rohit Sharma", companyName: "Acme" })).toBe("Rohit Sharma");
  });

  it("falls back to joining first and last name", () => {
    expect(extractPersonName({ firstName: "Rohit", lastName: "Sharma" })).toBe("Rohit Sharma");
  });

  it("finds a name nested one level down", () => {
    expect(extractPersonName({ user: { fullName: "Rohit Sharma" } })).toBe("Rohit Sharma");
  });

  it("does not mistake a company or brand name for a person", () => {
    expect(extractPersonName({ companyName: "Acme", brandName: "Generic" })).toBe("");
  });
});

describe("extractCompanyName", () => {
  it("reads companyName from the active role", () => {
    expect(extractCompanyName({ companyId: 110, companyName: "Acme Industries" })).toBe("Acme Industries");
  });

  it("returns empty when absent", () => {
    expect(extractCompanyName({ companyId: 110 })).toBe("");
  });
});
