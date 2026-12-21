---
title: Backend architecture
intro: FreshCraft is a platform for downloading Minecraft modpacks and playing on seasonal servers.
---

I designed and built the FreshCraft backend in PHP and Laravel. I was responsible for the application architecture, REST API, payment system, access control, integrations with gaming services and deployment.

## Application architecture {#architecture}

I built FreshCraft as a modular monolith. The backend runs as a single Laravel application, with each module responsible for a distinct part of the platform.

| Module | Responsibilities |
| :--- | :--- |
| Authentication | Sign-in, session management and integration with Microsoft and Xbox |
| Wallet | Account balances, debits, credits and transaction history |
| Payments | Payment provider integrations and incoming notifications |
| Subscriptions | Billing periods, renewals and plan changes |
| Modpack catalog | Version management, publishing releases and distributing files |
| Access rights | Which modpack versions and archive types each player can download |
| Game servers | Seasons, server access and delivery of in-game purchases |

I organized the application into three main layers.

- **Application** coordinates workflows through commands, queries and their handlers.
- **Domain** defines business rules, domain services, policies and contracts.
- **Infrastructure** implements contracts for data storage and external services.

<!-- markdownlint-disable MD033 -->
<figure class="flow">
  <figcaption>FreshCraft backend: request processing overview</figcaption>
  <div class="flow-row flow-pair">
    <div><strong>REST API</strong>Client requests</div>
    <div><strong>Filament</strong>Admin panel</div>
  </div>
  <div class="flow-row">
    <div class="flow-core"><strong>Application</strong>Modpack purchases and subscription renewals</div>
  </div>
  <div class="flow-row">
    <div class="flow-core"><strong>Domain</strong>Pricing plans, billing rules and access rights</div>
  </div>
  <div class="flow-row">
    <div class="flow-core"><strong>Infrastructure</strong>Repositories and external service clients</div>
  </div>
  <div class="flow-row flow-pair">
    <div><strong>Storage and queues</strong>PostgreSQL · Redis · S3</div>
    <div><strong>Integrations</strong>UnitPay · Minecraft (RCON)</div>
  </div>
</figure>
<!-- markdownlint-enable MD033 -->

The arrows show how a request is processed. I use interfaces for repositories and external services. Some domain services also use Eloquent directly. For example, when a player changes plans, the modpack purchase service locks the access record for the duration of the transaction.

When a player buys a modpack, a handler coordinates payment and access. Domain services decide which purchases and plan changes are allowed. I defined interfaces for the payment provider and bound their implementations through Laravel’s service container. This lets me test the purchase flow without contacting the provider.

I document key decisions in Architecture Decision Records (ADRs). Each record describes the problem, the approach I chose and its consequences.

## Payment system {#payments}

I built a wallet that tracks balances and transaction history and integrated it with UnitPay. FreshCraft supports one-time purchases, subscriptions with automatic renewal, gift codes and plan changes.

I separated payment confirmation from order fulfillment. When FreshCraft creates a payment, it records the purpose and details of the transaction. Once the provider confirms the charge, the application uses that purpose to select a handler. One credits the wallet, another renews a subscription and a third issues a server pass.

I can register a dedicated handler for a new type of purchase while keeping the same code for incoming payment notifications.

<!-- markdownlint-disable MD033 -->
<figure class="flow">
  <figcaption>Payment lifecycle</figcaption>
  <div class="flow-row">
    <div><strong>Payment created</strong>Amount, currency and purpose</div>
  </div>
  <div class="flow-row">
    <div><strong>Awaiting confirmation</strong>The outcome of the charge is still unknown</div>
  </div>
  <div class="flow-row flow-pair">
    <div><strong>UnitPay webhook</strong>The provider sends an update</div>
    <div><strong>Status lookup</strong>FreshCraft queries UnitPay by payment ID</div>
  </div>
  <div class="flow-row">
    <div><strong>Payment verification</strong>Check payment details and current status</div>
  </div>
  <div class="flow-row flow-pair">
    <div class="flow-error"><strong>ERROR</strong>Payment failed. The order stays unfulfilled.</div>
    <div class="flow-core"><strong>PAY</strong>Payment confirmed. Run the fulfillment handler.</div>
  </div>
</figure>
<!-- markdownlint-enable MD033 -->

UnitPay can send a `PAY` confirmation even after an `ERROR` notification. FreshCraft checks the payment details again before accepting the confirmation.

### When the provider times out {#payment-recovery}

By the time a request times out, the provider may already have charged the customer. Retrying immediately could charge them twice.

If the outcome is unknown after FreshCraft sends a charge request, the payment stays pending and the scheduler blocks a second charge for the same renewal.

I added a background process that reconciles these payments with UnitPay. It can only check a payment if FreshCraft has received the provider’s payment ID. Without that ID, we need to wait for a webhook or check the payment manually.

Reconciliation results and incoming webhooks go through the same handler. The application locks the payment record in PostgreSQL while updating its status. If confirmation arrives before the application handles the timeout, the payment retains its successful status. A duplicate notification leaves the wallet balance unchanged.

My regression tests cover both orders of arrival and repeated delivery of the same notification.

## Subscriptions and access rights {#subscriptions}

After a subscription expires, the player can still download the last modpack version they received. A one-time purchase also covers patches in the same release series. For example, buying `3.5.0` gives the player access to `3.5.1`. Moving to `3.6.0` requires another purchase or a subscription.

I modeled subscriptions, paid periods and access to individual releases separately. When a release goes live, FreshCraft determines which players get it. At download time, the API also checks whether the purchase covers the requested client or server archive.

The archives live in S3. Once the API verifies access, it returns a signed CDN link, the version number and a SHA-256 checksum so the client can verify the file.

## Minecraft server integration {#gaming-services}

I wrote a standalone PHP client for RCON, the protocol FreshCraft uses to send commands to Minecraft servers. I distribute the library as a Composer package with no Laravel dependency.

The client opens a TCP connection, authenticates, encodes packets and handles network errors and timeouts. I can replace the transport in tests.

The library supports arbitrary commands as well as typed commands that parse standard English replies from Minecraft Java Edition. For example, the client turns `Gave 4 [Dirt] to Steve` into an object with `player`, `itemName` and `count` fields.

The application decides how to act on the result. If a command to disconnect a player returns `No player was found`, the task is complete because the player has already left. For an item delivery, the same reply means the task must wait. When the player returns, the server sends a `player_join` webhook and FreshCraft queues the delivery again.

## Asynchronous processing and data consistency {#async-processing}

PostgreSQL can record a pass purchase even when the game server is offline. I split the purchase and the work of granting access into two stages.

In a single transaction, the application debits the wallet, records the access period and creates a task to add the player to the server’s whitelist. Once the transaction commits, Laravel dispatches the task to a Redis queue. This avoids processing uncommitted data, but the database commit and queue dispatch are separate operations: dispatch can fail after the commit. The persisted task records the intended work; post-commit dispatch alone does not guarantee delivery.

By the time a worker picks up a task, circumstances may have changed. A player might renew their subscription while a command to disconnect them is still in the queue. The worker checks access again before sending the command and skips stale tasks. A lock keyed by player and server IDs prevents two workers from changing the same player’s access to that server at once.

Workers retry temporary failures at increasing intervals. If the final attempt to add a player to the whitelist fails, the handler refunds the coins to their wallet. This only works if Horizon allows enough attempts for the handler to reach its own retry limit.

## Administration and operations {#operations}

I built a Filament admin panel for managing users, modpacks, subscriptions, payments and game servers. If a player has paid for a pass but can’t join the server, support staff can trace the purchase from the wallet debit to Minecraft’s reply to the whitelist command.

I split the Docker deployment into three groups of processes. The web application serves the REST API and the admin panel, workers process Redis queues and the scheduler runs subscription renewals and payment reconciliation.

I use PHPStan for static analysis and Laravel Pint for formatting. I write tests with Pest and PHPUnit and document REST API contracts with OpenAPI.
