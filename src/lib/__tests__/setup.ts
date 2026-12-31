import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

// Vitest doesn't auto-register RTL's cleanup the way Jest's global
// `afterEach` does, since these tests import test APIs explicitly rather
// than relying on globals - without this, each component test would
// render on top of the previous one's leftover DOM.
afterEach(() => {
  cleanup();
});
