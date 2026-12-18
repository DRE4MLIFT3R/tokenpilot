
import {
  describe,
  expect,
  it,
  vi,
  beforeEach,
  afterEach,
} from "vitest";

import { getClientIP } from "../src/lib/security/client-ip";

describe("Trusted Client IP", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "1");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  function request(headers: Record<string, string> = {}) {
    return new Request("https://example.com/api/intake", {
      headers,
    });
  }

  it("supports local development", () => {
    vi.stubEnv("NODE_ENV", "development");

    expect(getClientIP(request())).toBe("127.0.0.1");
  });

  it("accepts valid IPv4 addresses", () => {
    expect(
      getClientIP(request({
        "x-vercel-forwarded-for": "203.0.113.10",
      }))
    ).toBe("203.0.113.10");
  });

  it("accepts valid IPv6 addresses", () => {
    expect(
      getClientIP(request({
        "x-vercel-forwarded-for": "2001:db8::1",
      }))
    ).toBe("2001:db8::1");
  });

  it("rejects missing trusted headers", () => {
    expect(getClientIP(request())).toBeNull();
  });

  it("rejects invalid IP addresses", () => {
    expect(
      getClientIP(request({
        "x-vercel-forwarded-for": "invalid-ip",
      }))
    ).toBeNull();
  });

  it("ignores arbitrary forwarded headers", () => {
    expect(
      getClientIP(request({
        "x-forwarded-for": "203.0.113.20",
        "x-real-ip": "203.0.113.30",
      }))
    ).toBeNull();
  });

  it("rejects unsupported deployment platforms", () => {
    vi.stubEnv("VERCEL", "0");

    expect(
      getClientIP(request({
        "x-vercel-forwarded-for": "203.0.113.10",
      }))
    ).toBeNull();
  });

  it("prefers the intended platform header", () => {
    expect(
      getClientIP(request({
        "x-vercel-forwarded-for": "203.0.113.10",
        "x-forwarded-for": "203.0.113.20",
      }))
    ).toBe("203.0.113.10");
  });
});
