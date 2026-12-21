---
title: Game events and HTTP
---

## How events travel {#event-flow}

The mod runs on a Minecraft Forge server. When an in-game event occurs, the mod sends an HTTP request to a webhook endpoint. The receiving service decides how to handle it.

For example, a service could log the event or post a message in a chat. This lets the service change how it handles notifications independently of the game server.
