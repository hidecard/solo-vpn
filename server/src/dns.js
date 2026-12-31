// DNS-over-HTTPS forwarding for UDP DNS queries.
//
// Cloudflare Workers cannot send raw UDP, so Solo VPN supports UDP
// only for DNS (destination port 53): the DNS query datagram is sent
// as an HTTPS POST body to a DNS-over-HTTPS resolver and the response
// body is framed back to the client as the UDP reply.

export const DOH_ENDPOINT = 'https://cloudflare-dns.com/dns-query';

/**
 * Forward one DNS query (wire-format bytes) via DNS-over-HTTPS.
 * `fetchImpl` is injectable for tests. Resolves to the response
 * wire-format bytes; throws on a non-200 resolver reply.
 */
export async function forwardDnsQuery(query, fetchImpl = fetch) {
  const response = await fetchImpl(DOH_ENDPOINT, {
    method: 'POST',
    headers: {
      'content-type': 'application/dns-message',
      accept: 'application/dns-message',
    },
    body: query,
  });
  if (!response.ok) {
    throw new Error(`DNS-over-HTTPS resolver replied ${response.status}`);
  }
  return new Uint8Array(await response.arrayBuffer());
}
