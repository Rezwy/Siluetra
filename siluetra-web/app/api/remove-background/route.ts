import { proxyImage } from "@/lib/modal-proxy";

export const maxDuration = 240;

export async function POST(request: Request) {
  return proxyImage(request, {
    endpoint: process.env.SILUETRA_MODAL_URL,
    tokenId: process.env.MODAL_PROXY_TOKEN_ID,
    tokenSecret: process.env.MODAL_PROXY_TOKEN_SECRET,
  });
}
