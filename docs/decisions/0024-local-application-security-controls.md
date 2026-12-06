# 0024 — Security controls for the local application

- Status: Accepted
- Date: 2026-12-06
- Relates to: [ADR-0021](0021-local-first-product-direction.md), [ADR-0022](0022-workspace-and-first-increment.md)
- Supersedes in part: the CSRF and session-cookie requirements stated in
  [security architecture §3](../architecture/security-architecture.md)

## Context

Review of the first runnable increment found that the browser-facing
application — not the API — was reachable from the network, and that neither
process validated `Host` or `Origin`. A request to the machine's network
address returned a project's seed idea in full, and a spoofed `Host` header did
the same.

The API had been hardened to refuse a non-loopback bind, and that was believed
to be sufficient. It was not: the API is not the process a browser talks to.
The web application was running `next dev` with no host option, and Next.js
binds `0.0.0.0` by default.

This record states the controls now implemented, and what they do and do not
achieve. The security architecture described a per-install secret and a CSRF
token; §"The installation secret" below explains why neither is implemented in
the form described, and what was done instead.

## Decision

Four controls, applied to both processes.

### 1. Loopback binding, enforced twice

`@forge/security` exports `requireLoopbackAddress`, which accepts only
`127.0.0.1` or `::1`. `localhost` is refused: Node resolves it through the
system resolver, which may return a non-loopback address, so the address
actually bound would be decided outside the check.

Both servers apply it:

- The API validates `HOST` at startup and exits non-zero with a clear message.
- The web application starts through `scripts/verify-loopback.mjs`, which
  passes `-H 127.0.0.1` to Next and refuses to start if the resulting bind is
  not loopback. This is a wrapper rather than a flag because the flag alone
  fails silently if a future release changes or ignores it.

As a second line of defence, both check the address the operating system
actually assigned after `listen()` and refuse to serve if it is not loopback.
The API does this with `assertBoundToLoopback`; the web application does it by
binding a probe socket and asserting the result before handing the port to Next.

### 2. Host validation against an explicit allowlist

`OriginPolicy` accepts `localhost`, `127.0.0.1` and `::1` on the expected port
and nothing else. There is no wildcard form and no way to configure one:
attempting to add a wildcard or a routable hostname throws at construction.

Rejected, with a specific code for each:

| Condition                      | Code                 |
| ------------------------------ | -------------------- |
| Missing `Host`                 | `HOST_REQUIRED`      |
| Duplicate `Host` headers       | `HOST_DUPLICATED`    |
| Unparseable value              | `HOST_INVALID`       |
| Hostname not on the allowlist  | `HOST_NOT_ALLOWED`   |
| Port does not match the server | `HOST_PORT_MISMATCH` |

Duplicate headers are rejected because Node keeps the **first** value, so a
client can put an attacker-controlled `Host` first and have it retained while a
naive check reads something else.

### 3. Origin validation for state-changing requests

`Origin` is required on `POST`, `PATCH`, `PUT` and `DELETE`, and must name this
application on the expected port. `Origin: null` is refused, as are origins
carrying a path, credentials, a second port, or another localhost port — another
service on the same machine is a different application.

Missing origins are refused rather than permitted. There are no credentials to
distinguish a legitimate non-browser client from a malicious one, so accepting
an absent `Origin` would reopen the hole the check closes. The practical cost is
that `curl` and scripts must send an `Origin` header, which is documented.

### 4. Forwarded-header and request-target handling

The two servers differ here, and the difference is deliberate because their
stacks behave differently.

**The API** rejects `X-Forwarded-Host`, `X-Forwarded-Proto` and
`X-Forwarded-Port` outright, and rejects absolute-form request targets
(`GET http://evil.com/ HTTP/1.1`). Nothing on its path adds those headers, so
their presence can only be a forgery. The absolute-form check matters because
the request line's authority and the `Host` header can disagree, and a
validation that reads one while the application acts on the other is worthless.

**The web application** validates rather than rejects the forwarded headers.
Next.js populates them on every request it serves and preserves a
client-supplied value instead of overwriting it, so rejecting them would break
the application while ignoring them would let a client describe the server as
something it is not. Each is therefore checked against the same allowlist as
`Host`. The absolute-form check is not applied there because Next normalises
`request.url` to an absolute URL before middleware runs, which would make every
request fail.

### 5. No privileged internal caller

The web application's own requests to the API present the API's expected `Host`
and an `Origin` naming the web application — the same values a browser would
send. The internal path is held to the same standard as the public one, so there
is no caller that can be forged into a trusted position.

The browser's `Origin` is not forwarded. The browser's request terminated at the
web application, which then made a new request; forwarding the original headers
would let a crafted request carry a rejected `Origin` into a context that trusts
it.

## The installation secret

The security architecture proposed a per-install secret signing a session
cookie, plus a CSRF token. **Neither is implemented, and this record withdraws
that requirement.**

The reasoning:

`Origin` and `Host` validation already prevent the attack a CSRF token would
prevent. A cross-origin request carries a browser-set `Origin` that cannot be
forged, and a DNS-rebinding request carries a `Host` that is not on the
allowlist. Adding a token would duplicate that coverage.

More importantly, the mechanism as described depends on state FORGE does not
have. The proposal assumes a browser session with a cookie that another site
could ride. FORGE has no accounts, no login and no session cookie — ADR-0021
removed them. A session cookie exists only to authenticate a session, and there
is no session to authenticate. Introducing one solely to carry a CSRF
signature would add a credential and a storage format to protect against an
attack already blocked at a cheaper point.

What a secret _would_ add is a defence against a local process sending requests
directly, bypassing the browser. A secret stored in a file readable by the same
OS user is not a meaningful barrier to a process running as that user, and the
security architecture already says so: it does not promise protection against
another process running as the same user. Claiming otherwise would be dishonest
about what the control achieves.

The decision is therefore to implement none of it now. If FORGE later gains a
feature that requires a browser credential — anything that stores a per-user
identity or allows an extension to call the API — a secret becomes meaningful,
and this record should be superseded. The design notes for that case:

- **Generation:** 32 random bytes from `crypto.randomBytes`, hex-encoded.
- **Storage:** `<dataDir>/session-secret` with mode `0600`, created on first run
  and refused if its permissions are more permissive.
- **Rotation:** delete the file; the next start generates a new one and
  invalidates outstanding tokens, which is the correct behaviour for a rotation.
- **Use:** signs a short-lived token issued to the page and checked on
  state-changing requests, in addition to — never instead of — the checks above.

## Consequences

Easier: the application can no longer be reached from the network even if the
binding default changes again, because the guard fails the process rather than
warning. The policy is one package, unit-tested, shared by both processes, so
they cannot drift.

Harder: `curl` and other scripts must send `Origin` and target the loopback
address with the exact port. Documented in the README. The forwarded-header
handling is asymmetric between the two servers, which needs the explanation
above to remain clear to future readers.

Constrained: adding a routable hostname, a wildcard, or an extra port to the
allowlist requires changing code that refuses those things, not configuration.
That is intentional.

## Alternatives considered

**Bind to `0.0.0.0` and add authentication** — rejected. Authentication is
explicitly out of scope (ADR-0021), and adding it to enable network access
inverts the product's premise.

**Rely on the OS firewall** — rejected as a primary control. It cannot be
assumed present or correctly configured on a user's machine, and a tool that is
safe only when the user has configured their firewall is not safe by default.

**Wildcard the allowlist to any `localhost:*` port** — rejected. Another
service on another port is a different application with different privileges,
and a wildcard would let it read FORGE's data through the browser.

**A per-install secret as specified** — deferred for the reasons above; the
design is retained here so the work is not lost if the premise changes.
