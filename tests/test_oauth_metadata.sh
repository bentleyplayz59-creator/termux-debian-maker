#!/usr/bin/env bash
BASE="https://termux-mcp-bridge.bentleyplayz37.workers.dev"
AUTH="$(curl --silent --show-error --fail --max-time 20 "$BASE/.well-known/oauth-authorization-server")"
RESOURCE="$(curl --silent --show-error --fail --max-time 20 "$BASE/.well-known/oauth-protected-resource")"
RESOURCE_MCP="$(curl --silent --show-error --fail --max-time 20 "$BASE/.well-known/oauth-protected-resource/mcp")"
python3 - "$AUTH" "$RESOURCE" "$RESOURCE_MCP" <<'PY'
import json, sys
auth, resource, resource_mcp = map(json.loads, sys.argv[1:])
assert auth["issuer"] == "https://termux-mcp-bridge.bentleyplayz37.workers.dev"
assert auth["authorization_endpoint"].endswith("/authorize")
assert auth["token_endpoint"].endswith("/token")
assert auth["registration_endpoint"].endswith("/register")
assert "authorization_code" in auth["grant_types_supported"]
assert "refresh_token" in auth["grant_types_supported"]
assert "S256" in auth["code_challenge_methods_supported"]
assert "none" in auth["token_endpoint_auth_methods_supported"]
assert "termux" in auth["scopes_supported"]
expected = "https://termux-mcp-bridge.bentleyplayz37.workers.dev/mcp"
for metadata in (resource, resource_mcp):
    assert metadata["resource"] == expected
    assert "https://termux-mcp-bridge.bentleyplayz37.workers.dev" in metadata["authorization_servers"]
print("OAuth discovery and protected-resource metadata checks passed.")
PY
