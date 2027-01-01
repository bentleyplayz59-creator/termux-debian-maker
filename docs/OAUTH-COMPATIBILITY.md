# MCP OAuth compatibility

This repository packages the Termux-side device companion. MCP client OAuth is implemented by the Cloudflare Worker, not by the phone listener. The listener's `/device/*` pairing token is separate from an MCP client's OAuth access token.

## Client discovery and registration

Worker base URL:

`https://termux-mcp-bridge.bentleyplayz37.workers.dev`

MCP resource:

`https://termux-mcp-bridge.bentleyplayz37.workers.dev/mcp`

The authorization-server metadata advertises:

- Authorization code and refresh-token grants
- PKCE with S256
- Dynamic client registration
- Public clients with `token_endpoint_auth_method: none`
- Scope `termux`, optionally combined with `offline_access`

Both protected-resource metadata paths are supported:

- `/.well-known/oauth-protected-resource`
- `/.well-known/oauth-protected-resource/mcp`

Both identify the canonical MCP resource and the Worker as its authorization server.

## Authorization behavior

The authorization flow follows the working GitHub Agent MCP integration's public-client behavior:

1. Register redirect URIs with `POST /register`.
2. Start an authorization-code request with PKCE S256.
3. The authorization page asks for the Termux bridge authorization password.
4. The browser returns a short-lived authorization code to the registered redirect URI.
5. Exchange the code using the registered `client_id`, redirect URI, and PKCE verifier.
6. Use the returned bearer token for MCP requests. Refresh tokens are supported.

The `resource` parameter is not required to be repeated in the authorization form or token exchange. The Worker still publishes protected-resource metadata and challenges unauthenticated MCP requests with its metadata URL.

Access tokens and refresh tokens each have a one-year lifetime, matching the working GitHub Agent Worker. The access token is HMAC-signed and bound to the registered OAuth client ID and `termux` scope. Revoking a client invalidates its access and refresh authorization.

## MCP transport

- `POST /mcp`: JSON-RPC requests, including initialize, ping, tools/list, and tools/call.
- `GET /mcp`: authenticated Server-Sent Events stream.
- MCP protocol version: `2025-03-26`.

Tool declarations include OAuth security metadata for the `termux` scope.

## Device pairing remains independent

`termux-mcp setup` sends the device pairing password to `POST /device/pair` over HTTPS and stores only the returned device token locally. The listener then polls the device queue and submits results. It does not store MCP OAuth access tokens or refresh tokens.

Do not put the Worker authorization password, Upstash token, device token, or OAuth bearer tokens in source control, issue reports, or logs.
