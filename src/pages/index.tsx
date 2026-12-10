import {useEffect, useRef, useState, type ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import CodeBlock from '@theme/CodeBlock';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import ThemedImage from '@theme/ThemedImage';

import styles from './index.module.css';

const GITHUB_ORG = 'https://github.com/openrois';
const GITHUB_REPO = 'https://github.com/openrois/openrois';
const ROIS_SPEC = 'https://www.omg.org/spec/RoIS/2.0';
// The arXiv abstract URL of the paper (arXiv:2609.21178, announced 2026-09-21).
// Keep in sync with docusaurus.config.ts.
const PAPER_URL = 'https://arxiv.org/abs/2609.21178';

const APP_CODE = `import { RoISClient } from "@openrois/sdk";

const client = await RoISClient.connect("ws://localhost:8765");

// Discover components across every connected robot, then pick one by type.
const refs = await client.search();
const nav = refs.find((ref) => ref.includes("Navigation"))!;

// Read state synchronously.
const status = await client.query(nav, "component_status");

// React to events.
client.on("reached_target", (n) => console.log(n.params));
await client.subscribe(nav, "reached_target");

// Reserve an actuation component, command it, release it.
await client.bind(nav);
await client.setParameter(nav, [
  { name: "target_positions", data_type_ref: "string[]", value: '["kitchen"]' },
]);
await client.execute(nav, { command_type: "start" });
await client.release(nav);`;

const COMPONENT_CODE = `from openrois.components.core import Component, command, component, event
from openrois.interfaces.components import NAVIGATION_PROFILE


@component(NAVIGATION_PROFILE)
class Navigation(Component):
    """Translates RoIS Navigation into calls to your robot's own API."""

    def __init__(self, robot_url: str) -> None:
        self._robot_url = robot_url

    async def connect(self) -> None:
        self._robot = await MyRobotClient.open(self._robot_url)

    @command("start")
    async def start(self) -> None:
        target = self.parameters["target_positions"][0]
        await self._robot.go_to(target)
        self.emit("reached_target", target=target, is_final_target=True)

    @event("reached_target")
    async def reached_target(self) -> None:
        pass  # start emits the event when the robot arrives.`;

const WIRE_CODE = `// Service application to gateway
{ "jsonrpc": "2.0", "id": 7, "method": "rois.command.bind",
  "params": { "component_ref": "robot_1/Navigation" } }

{ "jsonrpc": "2.0", "id": 7, "result": { "return_code": "OK" } }

// Gateway to service application, pushed when the robot arrives
{ "jsonrpc": "2.0", "method": "rois.event.notify_event",
  "params": {
    "event_id": "evt-8b0c",
    "event_type": "reached_target",
    "subscribe_id": "sub-3f2a",
    "expire": "",
    "results": [
      { "name": "target", "data_type_ref": "string", "value": "kitchen" },
      { "name": "is_final_target", "data_type_ref": "bool", "value": "true" }
    ] } }`;

type Feature = {tag: string; title: string; body: ReactNode; to: string};

const FEATURES: Feature[] = [
  {
    tag: 'Engine',
    title: 'Recursive Engine',
    body: (
      <>
        One <code>Engine</code> class realizes both the main and the sub HRI Engine roles of
        RoIS. The gateway and every adapter share a single dispatch implementation.
      </>
    ),
    to: '/docs/concepts/architecture#one-engine-for-both-roles',
  },
  {
    tag: 'Architecture',
    title: 'One RoIS Protocol at Every Hop',
    body: (
      <>
        The RoIS method catalog from application to gateway, from gateway to adapter, and from
        engine to component. ROS 2, gRPC, and game engines stay inside adapters.
      </>
    ),
    to: '/docs/concepts/architecture#one-protocol-at-every-hop',
  },
  {
    tag: 'Protocol',
    title: 'JSON-RPC 2.0 over WebSocket',
    body: (
      <>
        The System, Command, Query, and Event interfaces of RoIS map to namespaced methods. The control
        plane works from browsers and across the internet.
      </>
    ),
    to: '/docs/reference/wire-protocol',
  },
  {
    tag: 'Types',
    title: 'Single Source of Truth',
    body: (
      <>
        RoIS types are authored once in Python, exported to JSON Schema, and generated into
        TypeScript and C#, and checked locally against the normative RoIS files.
      </>
    ),
    to: '/docs/project/type-generation',
  },
  {
    tag: 'Profiles',
    title: 'Profile-Driven Applications',
    body: (
      <>
        Applications discover components, commands, queries, and events at runtime, so one
        application works with any platform behind the gateway.
      </>
    ),
    to: '/docs/guides/service-application',
  },
  {
    tag: 'Components',
    title: 'Decorator-Based Components',
    body: (
      <>
        Declare a component with <code>@component</code>, and mark its RoIS messages with{' '}
        <code>@command</code>, <code>@query</code>, and <code>@event</code>. Write only the
        code that talks to your robot.
      </>
    ),
    to: '/docs/guides/components-and-adapters',
  },
];

type RoisInterface = {name: string; ns: string; ops: string[]; planned?: boolean};

const INTERFACES: RoisInterface[] = [
  {name: 'System', ns: 'rois.system.*', ops: ['connect', 'disconnect', 'get_profile']},
  {name: 'Command', ns: 'rois.command.*', ops: ['search', 'bind', 'set_parameter', 'execute', 'release']},
  {name: 'Query', ns: 'rois.query.*', ops: ['query']},
  {name: 'Event', ns: 'rois.event.*', ops: ['subscribe', 'unsubscribe', 'notify_event']},
  {
    name: 'Streaming',
    ns: 'streaming components',
    ops: ['connect_stream', 'suspend_stream', 'notify_stream_status'],
    planned: true,
  },
];

type StatusGroup = {label: string; kind: 'available' | 'progress' | 'planned'; items: string[]};

const STATUS: StatusGroup[] = [
  {
    label: 'Available',
    kind: 'available',
    items: [
      'RoIS interface types in Python, JSON Schema, TypeScript, and C#',
      'Recursive engine, gateway process, and component SDK (Python), on PyPI',
      'Client SDKs for JavaScript (npm), Python (PyPI), and Unity, passing one conformance list',
      'The OpenRoIS Inspector, and an MCP server that lets AI agents drive robots',
      'Reachy Mini adapter, run on the real robot and in simulation',
      'Kachaka adapter, run on the real robot, alongside the Reachy Mini behind one gateway',
      'MMDAgent-EX adapter: a virtual avatar behind one gateway with two physical robots',
      'Optional authentication and per-client allow lists at the gateway',
    ],
  },
  {
    label: 'In Progress',
    kind: 'progress',
    items: [
      'RoIS conformance: run-time XML component profiles and a conformance claim',
      'Applications and engines that recover from a restart',
    ],
  },
  {
    label: 'Planned',
    kind: 'planned',
    items: [
      'Media streaming, transport-neutral, with an optional WebRTC integration',
      'A stable API with semantic versioning guarantees (v1.0)',
    ],
  },
];

const STANDARDS = ['OMG RoIS 2.0', 'JSON-RPC 2.0', 'WebSocket', 'JSON Schema', 'ROS 2', 'Unity'];

const PAPER_BIBTEX = `@misc{carrera2026openrois,
  author        = {Carrera Villalobos, Sebastian and Arellano, Christopher Nolan and
                   Hitzmann, Arne and Morais Brito, Edilson and Utsumi, Akira and
                   Horikawa, Yukiko and Miyashita, Takahiro and Ishiguro, Hiroshi and
                   El Hafi, Lotfi},
  title         = {{OpenRoIS}: A Community-Driven Open-Source Middleware Implementing
                   the Robotic Interaction Service ({RoIS}) Framework for Physical
                   Robots, Virtual Avatars, and Digital Services},
  year          = {2026},
  eprint        = {2609.21178},
  archivePrefix = {arXiv},
  primaryClass  = {cs.RO},
  doi           = {10.48550/arXiv.2609.21178},
  url           = {https://arxiv.org/abs/2609.21178},
  note          = {Accepted at the 2027 IEEE/SICE International Symposium on
                   System Integration (SII 2027), to appear}
}`;

const BIBTEX = `@software{openrois,
  author  = {{OpenRoIS Community}},
  title   = {{OpenRoIS}: Open-Source Middleware Implementing the {OMG}
             Robotic Interaction Service ({RoIS}) Framework 2.0},
  url     = {https://openrois.org/},
  license = {Apache-2.0},
  year    = {2026}
}`;

function GitHubIcon(): ReactNode {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
      <path
        fill="currentColor"
        d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"
      />
    </svg>
  );
}

function PaperIcon(): ReactNode {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M9 13h6M9 17h6" />
    </svg>
  );
}

function SpecIcon(): ReactNode {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
      <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
    </svg>
  );
}

function HeroLinks(): ReactNode {
  return (
    <div className="sibling-hero__links">
      <Link className="sibling-hero__link" href={GITHUB_ORG}>
        <GitHubIcon />
        <span>OpenRoIS on GitHub</span>
      </Link>
      <Link className="sibling-hero__link" href={PAPER_URL}>
        <PaperIcon />
        <span>arXiv Preprint</span>
      </Link>
      <Link className="sibling-hero__link" href={ROIS_SPEC}>
        <SpecIcon />
        <span>OMG RoIS Specification</span>
      </Link>
    </div>
  );
}

function DemoVideo(): ReactNode {
  const ref = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  const poster = useBaseUrl('/video/inspector-demo-poster.jpg');
  const webm = useBaseUrl('/video/inspector-demo.webm');
  const mp4 = useBaseUrl('/video/inspector-demo.mp4');

  // Browsers only autoplay muted media, and React does not always reflect the
  // muted prop as an attribute after hydration or client-side navigation, so
  // set it from script and start playback explicitly. If the browser still
  // refuses, show a play button, which counts as the user gesture it wants.
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    const attempt = video.play();
    if (attempt) attempt.catch(() => setBlocked(true));
    // Some browsers accept a source, then never advance (decode failure or a
    // policy that rejects silently). Retry once, then offer the play button.
    const retry = window.setTimeout(() => {
      if (video.currentTime > 0.1) return;
      const again = video.play();
      if (again) again.catch(() => setBlocked(true));
    }, 2000);
    const check = window.setTimeout(() => {
      if (video.currentTime <= 0.1) setBlocked(true);
    }, 4500);
    return () => {
      window.clearTimeout(retry);
      window.clearTimeout(check);
    };
  }, []);

  const play = () => {
    const video = ref.current;
    if (!video) return;
    video.muted = true;
    video.play().then(() => setBlocked(false)).catch(() => setBlocked(true));
  };

  return (
    <div className={styles.videoWrap}>
      <video
        ref={ref}
        className={styles.demoVideo}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        poster={poster}
        aria-label="Screen recording of the OpenRoIS Inspector connecting to the gateway, binding mock/navigation, and running a command sequence with a concurrent group of two branches until every command ends OK."
        onError={() => setBlocked(true)}>
        <source src={mp4} type="video/mp4" />
        <source src={webm} type="video/webm" />
      </video>
      {blocked && (
        <button type="button" className={styles.playButton} onClick={play} aria-label="Play the recording">
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
            <path d="M8 5v14l11-7z" fill="currentColor" />
          </svg>
        </button>
      )}
    </div>
  );
}

function Hero(): ReactNode {
  const logoUrl = useBaseUrl('/img/logo.svg');
  return (
    <header className="sibling-hero">
      <div className="container sibling-hero__inner">
        <div className="sibling-hero__text">
          <div className="sibling-hero__brand">
            <img className="sibling-hero__logo" src={logoUrl} alt="OpenRoIS logo" width={64} height={64} />
            <div className="sibling-hero__eyebrow">
              <a href={ROIS_SPEC} className="sibling-hero__eyebrow-item">
                OMG RoIS 2.0
              </a>
              <span className="sibling-hero__eyebrow-dot" />
              <span className="sibling-hero__eyebrow-item">Alpha</span>
              <span className="sibling-hero__eyebrow-dot" />
              <span className="sibling-hero__eyebrow-item">Apache License 2.0</span>
            </div>
          </div>
          <Heading as="h1" className="sibling-hero__title">
            <span className="sibling-hero__name">OpenRoIS</span>: One Standard Interface for Physical
            Robots, Virtual Avatars, and Digital Services
          </Heading>
          <p className="sibling-hero__lead">
            A community-driven open-source middleware implementing the OMG Robotic Interaction
            Service (RoIS) Framework 2.0. Service applications control physical robots, virtual
            avatars, and digital services through standard, symbolic interfaces, locally or over the
            internet.
          </p>
          <div className="sibling-buttons">
            <Link className="button button--primary button--lg sibling-cta" to="/docs/getting-started/quickstart">
              Get Started
            </Link>
            <Link className="button button--secondary button--lg sibling-cta-secondary" to="/docs/intro">
              Documentation
            </Link>
          </div>
          <HeroLinks />
        </div>
        <div className="sibling-hero__media">
          <figure className="sibling-hero__figure">
            <div className="sibling-window">
              <div className="sibling-window__bar">
                <span />
                <span />
                <span />
                <em>localhost:8080 · OpenRoIS Inspector</em>
              </div>
              <DemoVideo />
            </div>
            <figcaption className="sibling-hero__caption">
              The OpenRoIS Inspector against the mock adapter, no robot attached.{' '}
              <Link to="/docs/getting-started/quickstart">Run It Yourself →</Link>
            </figcaption>
          </figure>
        </div>
      </div>
    </header>
  );
}

function Why(): ReactNode {
  return (
    <section className="sibling-section">
      <div className="container">
        <div className="sibling-section__head">
          <span className="sibling-kicker">Why OpenRoIS</span>
          <Heading as="h2">Write the Application Once. Integrate Each Platform Once.</Heading>
          <p>
            Service applications for human-robot interaction are usually written against the
            interface of one platform, so every change of hardware forces a rewrite. RoIS 2.0
            standardizes the interaction at the symbolic level, and OpenRoIS provides the
            maintained implementation, SDKs, and adapters that the standard needs in practice.
          </p>
        </div>
        <figure className={styles.figure}>
          <ThemedImage
            alt="With vendor-specific interfaces, N applications and M platforms, whether physical robots, virtual avatars, or digital services, need N times M integrations. With OpenRoIS, they need N plus M."
            sources={{
              light: useBaseUrl('/img/openrois-concept.svg'),
              dark: useBaseUrl('/img/openrois-concept-dark.svg'),
            }}
          />
        </figure>
      </div>
    </section>
  );
}

function Features(): ReactNode {
  return (
    <section className="sibling-section sibling-section--alt">
      <div className="container">
        <div className="sibling-section__head">
          <span className="sibling-kicker">What OpenRoIS Provides</span>
          <Heading as="h2">The Building Blocks for Putting RoIS to Work</Heading>
        </div>
        <div className="sibling-card-grid">
          {FEATURES.map((f) => (
            <Link key={f.title} to={f.to} className="sibling-card">
              <span className="sibling-tag">{f.tag}</span>
              <Heading as="h3">{f.title}</Heading>
              <p>{f.body}</p>
              <span className="sibling-card__more">Learn more →</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function Interfaces(): ReactNode {
  return (
    <section className="sibling-section">
      <div className="container">
        <div className="sibling-section__head">
          <span className="sibling-kicker">The Five RoIS Interfaces</span>
          <Heading as="h2">Standard Operations over <span className={styles.nowrap}>JSON-RPC 2.0</span></Heading>
          <p>
            RoIS 2.0 defines what a service application can ask of an HRI Engine. OpenRoIS maps each
            operation onto a JSON-RPC 2.0 method, with requests, responses, and asynchronous
            notifications over one WebSocket connection.
          </p>
        </div>
        <div className={styles.interfaceGrid}>
          {INTERFACES.map((i) => (
            <div key={i.name} className={styles.interfaceCard}>
              <div className={styles.interfaceHead}>
                <Heading as="h3">{i.name}</Heading>
                {i.planned && <span className="status-pill status-pill--planned">Planned</span>}
              </div>
              <code className={styles.ns}>{i.ns}</code>
              <ul>
                {i.ops.map((op) => (
                  <li key={op}>
                    <code>{op}</code>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="sibling-center-link">
          <Link to="/docs/reference/wire-protocol">Read the Wire Protocol Reference →</Link>
        </div>
      </div>
    </section>
  );
}

function Architecture(): ReactNode {
  return (
    <section className="sibling-section sibling-section--alt">
      <div className="container">
        <div className="sibling-section__head">
          <span className="sibling-kicker">Architecture</span>
          <Heading as="h2">The RoIS Model, Realized as Processes You Can Deploy</Heading>
          <p>
            The gateway hosts the main HRI Engine. Each adapter hosts a sub HRI Engine for one robot,
            avatar, or service, and reaches it through the transport that platform requires. Media
            stays on a separate data plane.
          </p>
        </div>
        <figure className={styles.figure}>
          <ThemedImage
            alt="OpenRoIS architecture: service applications, among them an AI agent through the MCP server, the gateway hosting the main HRI Engine, adapters hosting sub HRI Engines for physical robots, virtual avatars, and digital services, and their hosts."
            sources={{
              light: useBaseUrl('/img/openrois-architecture.svg'),
              dark: useBaseUrl('/img/openrois-architecture-dark.svg'),
            }}
          />
        </figure>
        <div className="sibling-center-link">
          <Link to="/docs/concepts/architecture">Explore the Architecture →</Link>
        </div>
      </div>
    </section>
  );
}

function Code(): ReactNode {
  return (
    <section className="sibling-section">
      <div className={clsx('container', styles.codeSection)}>
        <div className={styles.codeText}>
          <span className="sibling-kicker">For Developers</span>
          <Heading as="h2">Build on Either Side of the Standard</Heading>
          <p>
            Application developers use an SDK to address any platform through the RoIS interfaces.
            Robot developers write components that translate those interfaces into calls to their
            own stack, and the adapter framework handles the rest.
          </p>
          <ul className={styles.checkList}>
            <li>JavaScript SDK for web and Node.js applications</li>
            <li>Python SDK for scripts and services</li>
            <li>Unity SDK for desktop, mobile, and VR applications</li>
            <li>Python component SDK for adapters, with ROS 2 support</li>
          </ul>
          <Link className="button button--primary" to="/docs/getting-started/quickstart">
            Run the Quick Start
          </Link>
        </div>
        <div className={styles.codeTabs}>
          <Tabs>
            <TabItem value="app" label="Service Application">
              <CodeBlock language="ts">{APP_CODE}</CodeBlock>
            </TabItem>
            <TabItem value="component" label="Component">
              <CodeBlock language="python">{COMPONENT_CODE}</CodeBlock>
            </TabItem>
            <TabItem value="wire" label="On the Wire">
              <CodeBlock language="json">{WIRE_CODE}</CodeBlock>
            </TabItem>
          </Tabs>
        </div>
      </div>
    </section>
  );
}

function Status(): ReactNode {
  return (
    <section className="sibling-section sibling-section--alt">
      <div className="container">
        <div className="sibling-section__head">
          <span className="sibling-kicker">Project Status</span>
          <Heading as="h2">Built in the Open, One Capability at a Time</Heading>
          <p>
            OpenRoIS is alpha software with an unstable API. The foundations are in place and
            demonstrated with a physical robot. The rest of the RoIS surface follows a public roadmap.
          </p>
        </div>
        <div className={styles.statusGrid}>
          {STATUS.map((g) => (
            <div key={g.label} className={styles.statusCard}>
              <span className={clsx('status-pill', `status-pill--${g.kind}`)}>{g.label}</span>
              <ul>
                {g.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="sibling-center-link">
          <Link to="/docs/project/roadmap">See the Full Roadmap →</Link>
        </div>
      </div>
    </section>
  );
}

function Community(): ReactNode {
  return (
    <section className="sibling-section">
      <div className="container sibling-community">
        <div className="sibling-community__card">
          <span className="sibling-kicker">Get Involved</span>
          <Heading as="h2">Help Carry RoIS into Practice</Heading>
          <p>
            OpenRoIS is community-driven and developed in the open under the Apache License 2.0.
            Components for new robots
            are the natural entry point, and the roadmap lists work that can be picked up in
            parallel.
          </p>
          <div className="sibling-chips">
            {STANDARDS.map((s) => (
              <span key={s} className="sibling-chip">
                {s}
              </span>
            ))}
          </div>
          <div className="sibling-buttons">
            <Link className="button button--primary" href={GITHUB_REPO}>
              Contribute on GitHub
            </Link>
            <Link className="button button--secondary" to="/docs/project/contributing">
              Contributing Guide
            </Link>
          </div>
        </div>
        <div className="sibling-community__card">
          <span className="sibling-kicker">Cite OpenRoIS</span>
          <Heading as="h3">Using OpenRoIS in Your Research?</Heading>
          <p>
            The position paper describing OpenRoIS is accepted at SII 2027. Until it appears in
            the proceedings, please cite its preprint,{' '}
            <Link href={PAPER_URL}>arXiv:2609.21178</Link>, or the software. The repository
            also provides a CITATION.cff file.
          </p>
          <CodeBlock language="bibtex">{PAPER_BIBTEX}</CodeBlock>
          <CodeBlock language="bibtex">{BIBTEX}</CodeBlock>
        </div>
      </div>
    </section>
  );
}

export default function Home(): ReactNode {
  return (
    <Layout
      title="Open-source middleware for the OMG RoIS Framework 2.0"
      description="OpenRoIS implements the OMG Robotic Interaction Service (RoIS) Framework 2.0. Control physical robots, virtual avatars, and digital services through standard interfaces. Apache License 2.0.">
      <Hero />
      <main>
        <Why />
        <Architecture />
        <Features />
        <Interfaces />
        <Code />
        <Status />
        <Community />
      </main>
    </Layout>
  );
}
