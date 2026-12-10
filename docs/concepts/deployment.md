---
sidebar_label: Deployment
sidebar_position: 3
description: Where the OpenRoIS processes run, from one laptop to the internet, how a gateway is secured, and how media travels.
---

# Deployment

The control plane is uniform, so deployments of very different scales differ mainly in
**where the processes run**. The application, the gateway, and the adapters are the same
software in every case.

## Topologies

### Single Host

Everything runs on one machine: the application, the gateway, and the adapter. This is the
development setup, and it also suits a robot whose onboard computer runs the whole stack.

```mermaid
flowchart LR
    subgraph Host["One machine"]
        App["Service Application"] -->|WebSocket| GW["Gateway"]
        GW -->|WebSocket| AD["Adapter"]
        AD --> R["Robot"]
    end
```

### Local Network

A gateway on the network serves several robots, each with its own adapter, and presents
one aggregated profile to the application.

```mermaid
flowchart LR
    App["Service Application"] -->|WebSocket| GW["Gateway"]
    GW -->|WebSocket| A1["Adapter"] --> R1["Robot 1"]
    GW -->|WebSocket| A2["Adapter"] --> R2["Robot 2"]
```

### Across the Internet

The operator application, the gateway, and each robot may be in three different places, as
in teleoperation. WebSocket connections are outbound from the adapters, so robots behind a
firewall can join a gateway elsewhere. The gateway serves plain WebSocket, so a reverse
proxy in front of it terminates TLS, and an auth file decides who may connect
([security](#security)).

```mermaid
flowchart LR
    App["Operator application<br/>(remote)"] -->|WebSocket| GW
    subgraph Cloud["Cloud or edge"]
        GW["Gateway"]
    end
    GW -->|WebSocket| A1["Adapter"] --> R1["Robot at site A"]
    GW -->|WebSocket| A2["Adapter"] --> R2["Robot at site B"]
```

### Remote Compute

Components that need more compute than a robot carries, such as speech recognition or
large perception models, run in a separate adapter next to the compute, or as local
components of the gateway. The application cannot tell the difference: `search` returns
every component, and `bind` and `execute` behave identically wherever the component runs.

```mermaid
flowchart LR
    App["Service Application"] -->|WebSocket| GW["Gateway"]
    GW -->|WebSocket| PA["Perception adapter<br/>GPU host"] --> M["Models"]
    GW -->|WebSocket| RA["Robot adapter"] --> R["Robot"]
```

### Robots and Virtual Avatars Together

Nothing in the gateway or the SDKs is specific to physical robots. A virtual avatar
rendered in a game engine gets its own adapter, and an application addresses it with the
same calls it uses for a robot. A real Reachy Mini and a simulated one already run behind
one gateway this way, and the MMDAgent-EX adapter puts a virtual avatar behind one gateway
with two physical robots ([roadmap](../project/roadmap.md)).

## Security

The RoIS `connect` operation takes no credentials, because the specification assumes a
trusted network. OpenRoIS adds authentication and authorization at the gateway as an
extension that sits outside the RoIS messages, so no method, field or return code
changes, and every client SDK works with it.

- **Authentication** happens at the WebSocket upgrade, before any RoIS message. The
  gateway reads an auth file of hashed bearer tokens, which `openrois-gateway auth add`
  creates, or trusts a user name header from a reverse proxy that signs users in. A
  connection without a valid identity gets HTTP 401.
- **Allow lists** say, for each client, which components it may see and which it may
  bind. A component a client may not see answers like one that does not exist, so it
  cannot learn that the component is there.
- **Adapters** have tokens of their own, each bound to the engine ids it may serve, so
  one adapter cannot take the place of another.
- **Allowed origins.** A browser applies no same-origin rule to WebSockets, so the
  gateway refuses an upgrade from a web page whose origin is not on its list, by default
  the pages of its own machine. Programs and adapters send no origin and always pass.
- **No token in the logs.** The gateway, the adapters and the Python SDK show tokens as
  `REDACTED`, also at debug level.

Authentication is **optional, and off by default**. Without an auth file the gateway
accepts every peer with every permission, as RoIS 2.0 does. It listens on `127.0.0.1`
by default, and the Docker Compose quickstart publishes its port on loopback only, so a
first run needs no token. Bound to any other address without an auth file, it logs one
warning at startup.

:::warning
**Without an auth file, anyone who reaches the gateway can see and command every robot
behind it.** On a shared network, such as conference or campus Wi-Fi, that is a safety
matter for a physical robot, not only a data one. Turn authentication on before a
gateway listens on a network you do not control.
:::

The gateway speaks plain WebSocket and has no TLS of its own. Whenever traffic leaves the
machine, a reverse proxy in front of it terminates TLS, above all when clients send
tokens. Adapters connect on `/adapter`, and service applications on any other path, so a
proxy can tell them apart.

[Secure a gateway](../guides/securing-a-gateway.md) walks through the three setups, from
a laptop to a deployment behind a reverse proxy with TLS and single sign-on, with
configurations for nginx and Caddy and a checklist.

### What It Does Not Do Yet

- Tokens do not expire. Revoking one means removing it from the auth file and
  restarting the gateway.
- An allow list says what a client may see and bind, not which commands it may run on a
  component it holds.
- Browsers send their token in the `token` query parameter, which proxies and browser
  history may record.
- The [MCP server](../guides/ai-agents.md#safety) has no authentication of its own in
  its HTTP mode. Keep it on loopback, or use stdio.

The [security policy](https://github.com/openrois/openrois/blob/dev/SECURITY.md) lists
these limits in full.

### Reporting a Vulnerability

Please do not open a public issue for a security problem. Report it privately on GitHub,
from the **Security** tab of [openrois/openrois](https://github.com/openrois/openrois/security),
with **Report a vulnerability**. If you cannot use GitHub, email **info@coarobo.com** with
the subject "OpenRoIS security report". See the
[security policy](https://github.com/openrois/openrois/blob/dev/SECURITY.md).

## Media

RoIS 2.0 standardizes stream **control** through the AudioStreaming and VideoStreaming
components, and leaves media encoding and transport to implementations. OpenRoIS keeps it
that way: it does not prescribe a media transport. A streaming component returns a
descriptor of its stream (its protocol, its endpoint, and what a client needs to connect),
and the engine routes it like any other result. The engine has no media dependencies and
opens no media ports, and media flows directly between the source and the consumer.

An adapter that already publishes RTSP, WHEP, a ROS 2 topic or a managed video service
returns that. For deployments with no media stack of their own, an optional WebRTC
integration is planned as the default. With it, the RoIS messages map onto WebRTC like
this:

| RoIS stream control | WebRTC counterpart |
|---------------------|--------------------|
| `set_parameter` for encoding and transport | SDP offer |
| `connect_stream` and its results | Peer connection established, SDP answer or media URL |
| `notify_stream_status` | Connection state changes |
| `suspend_stream`, `resume_stream` | Track disabled or enabled |
| `disconnect_stream` | Peer connection closed |

:::note[Status]
The engine serves the AudioStreaming and VideoStreaming profiles like any other component.
No streaming component ships yet, and media is [planned](../project/roadmap.md) as a
release of its own.
:::

Speech Synthesis is not a streaming component: the robot speaks text through its own
speaker, on a command. Audio Streaming and Video Streaming control live media that travels
between the robot and a remote operator.
