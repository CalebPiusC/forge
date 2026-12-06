# 0016 — One identity seam, two modes: installation session and accounts

- **Status:** **Superseded by [ADR-0021](0021-local-first-product-direction.md)** (2026-12-06). Never approved.
  Originally proposed, extending ADR-0009. FORGE now has no accounts.
- **Date:** 2026-12-06
- **Related:** ADR-0009, ADR-0014, ADR-0015, [security architecture](../architecture/security-architecture.md)

## Context

ADR-0009 correctly decided that a single-user local installation needs no
accounts. ADR-0014 now requires a hosted deployment, which cannot exist
without real identity: users must be able to sign in from any browser, and
their projects must be isolated from every other user's.

The trap is treating these as two systems. Two systems become two
authorisation models, and authorisation is exactly where mistakes become data
leaks.

## Decision

Define **one identity interface** with two implementations. Identity mode is
deployment configuration; every domain module sees only the interface.

```text
IdentityProvider
├── currentActor(request) → Actor | null
└── assertCan(actor, action, subject) → void | throws
```

| Mode       | Implementation                     | Actor              | Tenancy                |
| ---------- | ---------------------------------- | ------------------ | ---------------------- |
| **Local**  | Installation session               | The operator       | One fixed tenant       |
| **Hosted** | Accounts (email/federated sign-in) | Authenticated user | One tenant per account |

Rules:

1. **Authorisation is checked in one place**, against the interface, on every
   request. Domain modules never branch on deployment mode.
2. **`tenant_id` is on every row** (already adopted in ADR-0009) and is
   supplied by the identity provider — never by the client.
3. **Hosted authentication uses a vetted approach**: an established library
   or provider for sessions, passwordless or federated sign-in, and standard
   primitives. Hand-rolled password hashing or session logic is prohibited.
4. **Approval authority is an authorisation rule, not a UI rule.** The
   mentor's interface has no approval capability in either mode (ADR-0006);
   only an authenticated human actor can produce an approval event.
5. **Accounts are introduced once, in a dedicated milestone**, not
   incrementally scattered through the codebase.

### What must not happen

- No `if (process.env.DEPLOYMENT === 'hosted')` in domain code.
- No domain query that omits the tenant predicate "because local has one
  tenant".
- No separate hosted authorisation path that can drift from the local one.

## Consequences

**Positive**

- One authorisation model, tested once, correct in both deployments.
- Adding accounts is an implementation of an existing interface, not a
  redesign of the domain.
- The local mode stays account-free as approved.

**Negative**

- The team must resist the temptation to special-case hosted behaviour in
  domain modules; this is a review responsibility.
- Hosted authentication brings real security obligations: session handling,
  account recovery, and abuse prevention. These are unavoidable for a hosted
  product and should be scheduled, not improvised.

## Alternatives considered

| Alternative                                                  | Why not chosen                                                                                                       |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| **Accounts everywhere, including local**                     | Forces local users through a sign-up flow for a tool they run themselves; contradicts ADR-0009 and hurts onboarding. |
| **No abstraction; add auth into routes when hosted arrives** | Guarantees two authorisation paths and a retrofit across every endpoint.                                             |
| **Third-party identity platform for both**                   | Adds an external dependency to a local-first tool that must work offline.                                            |

## Revisit when

- Organisations require shared workspaces or role-based permissions; that is a
  new authorisation model, not an extension of this one.
