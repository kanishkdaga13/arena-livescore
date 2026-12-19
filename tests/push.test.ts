import { describe, expect, it } from "vitest";
import { isPushEndpoint } from "@/lib/push-endpoint";

describe("push addresses", () => {
  it("accepts the browsers' push services", () => {
    for (const url of [
      "https://fcm.googleapis.com/fcm/send/abc:def",
      "https://jmt17.google.com/fcm/send/abc",
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://wns2-par02p.notify.windows.com/w/?token=abc",
      "https://web.push.apple.com/abc",
    ]) expect(isPushEndpoint(url), url).toBe(true);
  });
  it("refuses anything else", () => {
    for (const url of [
      "http://fcm.googleapis.com/x", "https://localhost/x", "https://169.254.169.254/latest", "https://example.com/?fcm.googleapis.com",
      "https://evilgoogleapis.com/x", "https://fcm.googleapis.com.evil.com/x", "https://fcm.googleapis.com:8443/x", "https://a@fcm.googleapis.com/x", "nonsense",
    ]) expect(isPushEndpoint(url), url).toBe(false);
  });
});
