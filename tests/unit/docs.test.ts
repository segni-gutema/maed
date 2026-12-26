import { describe, expect, it } from "vitest";
import { checkDocs } from "../../scripts/check-docs";

describe("documentation references", () => {
  it("keeps links, repo paths, headings, and pnpm scripts valid", () => {
    const result = checkDocs(process.cwd());

    expect(result.files).toBeGreaterThan(0);
    expect(result.errors).toEqual([]);
  });
});
