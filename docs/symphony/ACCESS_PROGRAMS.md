# Standard ChatGPT access only

## Diagnosis and precise request path

Installed binary: `/Applications/ChatGPT.app/Contents/Resources/codex`, `codex-cli 0.155.0-alpha.9`, source tag commit `434535bddfaf405a032f57be3c1096dd25ff6312`. The inspected personal `~/.codex/config.toml`, IMULAB setup and Symphony reference contain no setting that requests `access_programs`.

In this exact Codex source:

1. `codex-rs/app-server/src/request_processors/turn_processor.rs:661` maps an optional turn `cyberAccessProgram` into `cyber_access_program`.
2. `codex-rs/core/src/client.rs:1663` (HTTP) and `:1808` (WebSocket) set `request.access_programs` from that optional turn value.
3. `codex-rs/core/src/cyber_access_program.rs:5–12` returns a value only for a supplied programme and ChatGPT authentication.
4. `codex-rs/codex-api/src/common.rs` serializes the optional field with `skip_serializing_if = "Option::is_none"`; omission removes it from the backend payload.

The original failing request was not available and the error was not reproduced in a fresh session, so the original caller that supplied the value is **not proven**. This is an account/request capability mismatch, not an IMULAB application defect. Source tracing identifies the serialization path, not evidence that the desktop UI itself supplied the field.

## Local fix

The isolated `tools/symphony/app_server.py` bridge recursively removes `access_programs`, `accessPrograms`, `cyberAccessProgram` and `cyber_access_program` keys from requests. It permits fresh sessions only and rejects resume/fork so persisted programme state cannot be inherited. It never sends `"standard"` as a programme value: the field is entirely absent.

The dedicated config has no programme fields, plugins, MCP servers, special account mode or alternative model provider. The bridge sanitizes the worker environment and removes Symphony's tracker tools. No account capability was enabled, spoofed or requested. No desktop installation, global config, auth store or running sprint session was patched, restarted or replaced.

A separate compatibility issue was observed: the personal default `gpt-5.3-codex` is rejected by this account. `model/list` advertised `gpt-6-astra` as the normal default; a read-only turn and a synthetic coding turn both completed with that model. Only the dedicated Symphony configuration uses it. The existing personal config is unchanged.

## Verification and update guard

- Actual `initialize`, `thread/start`, `turn/start`, `turn/completed` flow succeeded through normal ChatGPT authentication.
- Direct read-only probe returned `IMULAB_STANDARD_OK`.
- Final bridge coding canary created exactly `CANARY.md` with that marker in an otherwise empty temporary workspace, with no access-program fields in captured client requests.
- We did not intercept encrypted backend traffic. Backend omission follows the exact source path above and absence of per-turn selectors; successful live inference provides the account compatibility check.
- Unit tests exercise nested stripping, no automatic approval, no raw tracker tools and rejection of resume.
- `versions.json` pins the actual executable digest. A desktop update changes that digest and stops the bridge until schema, request and canary checks pass again. Do not “fix” a rejection by adding programme values or broadening account permissions.
- The pinned Symphony example uses unsafe-for-this-project `approval_policy: never`; its default `reject` object also differs from this Mac's schema. Our explicit `on-request` policy is supported and leaves permission requests blocked for review.

Sources: [turn processor](https://github.com/openai/codex/blob/434535bddfaf405a032f57be3c1096dd25ff6312/codex-rs/app-server/src/request_processors/turn_processor.rs#L661), [client request assembly](https://github.com/openai/codex/blob/434535bddfaf405a032f57be3c1096dd25ff6312/codex-rs/core/src/client.rs#L1663), [optional programme mapping](https://github.com/openai/codex/blob/434535bddfaf405a032f57be3c1096dd25ff6312/codex-rs/core/src/cyber_access_program.rs), [request serializer](https://github.com/openai/codex/blob/434535bddfaf405a032f57be3c1096dd25ff6312/codex-rs/codex-api/src/common.rs).
