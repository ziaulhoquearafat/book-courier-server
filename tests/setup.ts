import { beforeEach, vi } from "vitest";

// Replace the three outside services with in-memory fakes, for every test.
// The factories import the shared state lazily, because vi.mock is hoisted
// above the imports of this file.

vi.mock("../src/config/db", async () => {
  const { db } = await import("./helpers/mocks.js");
  return { connectDB: async () => db };
});

vi.mock("../src/config/firebase", async () => {
  const { verifyIdToken } = await import("./helpers/mocks.js");
  return { default: { auth: () => ({ verifyIdToken }) } };
});

vi.mock("../src/config/stripe", async () => {
  const { stripeMock } = await import("./helpers/mocks.js");
  return { default: stripeMock };
});

beforeEach(async () => {
  const { fakeDb, resetStripeMock } = await import("./helpers/mocks.js");
  fakeDb.reset();
  resetStripeMock();
  // Keep expected error logs out of the test output
  vi.spyOn(console, "error").mockImplementation(() => {});
});
