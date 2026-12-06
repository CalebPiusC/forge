# apps/api — planned API service

**Status: not implemented.** This directory reserves the place for FORGE's
API service. No framework, API style, data store, or AI provider has been
selected and no code exists yet; see the
[architecture overview](../../docs/architecture/architecture-overview.md)
for the open questions that must be decided and recorded as
[decision records](../../docs/decisions/README.md) before implementation.

When built, this service will expose FORGE's application services to clients
(such as the planned web application), keeping business logic and any AI
integration out of the presentation layer, with shared contracts defined in
[`packages/types`](../../packages/types/).
