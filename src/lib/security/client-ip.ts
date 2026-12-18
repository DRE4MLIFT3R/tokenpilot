
import { isIP } from "node:net";

export function getClientIP(
  request: Request
): string | null {
  // Local development
  if (process.env.NODE_ENV === "development") {
    return "127.0.0.1";
  }

  // Only support the intended deployment platform
  if (process.env.VERCEL !== "1") {
    return null;
  }

  const forwarded = request.headers.get(
    "x-vercel-forwarded-for"
  );

  if (!forwarded) {
    return null;
  }

  const ip = forwarded.split(",")[0].trim();

  if (!isIP(ip)) {
    return null;
  }

  return ip;
}
