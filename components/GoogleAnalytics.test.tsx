import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GoogleAnalytics from "./GoogleAnalytics";

// Network/script execution belongs to Next/Google. Exercise our consent
// lifecycle against the existing gtag boundary after initial tag loading.
vi.mock("next/script", () => ({ default: () => null }));
vi.mock("@/lib/ga4-config", () => ({ GA_MEASUREMENT_ID: "G-TEST123" }));

const gtag = vi.fn();
beforeEach(() => {
  localStorage.clear();
  gtag.mockClear();
  Object.assign(window, { gtag });
});
afterEach(() => { cleanup(); Reflect.deleteProperty(window, "gtag"); });

describe("GoogleAnalytics consent lifecycle", () => {
  it.each(["betredge:gdpr-consent", "storage"])(
    "restores analytics after reacceptance via %s without granting ads",
    (event) => {
      localStorage.setItem("gdpr_consent", "accepted");
      render(<GoogleAnalytics />);
      const decide = (value: string) => act(() => {
        localStorage.setItem("gdpr_consent", value);
        window.dispatchEvent(event === "storage"
          ? new StorageEvent("storage", { key: "gdpr_consent" })
          : new Event(event));
      });
      decide("declined");
      expect(gtag).toHaveBeenLastCalledWith("consent", "update", expect.objectContaining({ analytics_storage: "denied", ad_storage: "denied" }));
      decide("accepted");
      expect(gtag).toHaveBeenLastCalledWith("consent", "update", expect.objectContaining({ analytics_storage: "granted", ad_storage: "denied" }));
    },
  );
});
