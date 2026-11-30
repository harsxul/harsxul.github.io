// All site content lives here. Edit this file to change the site.

export const profile = {
  name: "Harshul Bhatt",
  short: "Harsh",
  tagline: ["Physics", "Computation", "AI"],
  status: "M.Sc. CSE @ TUM · Data & AI Engineer @ UVC Partners · Munich",
  blurb:
    "I build models that respect the physics of whatever they describe, and the systems that keep them honest. Currently a master's student in computational science at TUM and a data and AI engineer at a venture fund in Munich.",
  about: [
    "I grew up in the Indian Himalayas, studied engineering physics at IIT Bombay, spent an exchange semester at KAIST, and am now in Munich doing a master's in Computational Science and Engineering at TUM. Physics came first, computing crept in through the projects that needed it.",
    "Alongside research I build AI and data systems in industry. At UVC Partners, a Munich and Berlin B2B venture fund, I work on investment-intelligence infrastructure: ingestion pipelines, LLM-based extraction services, and agent tooling. At the university I sit on the Education Task Force of CSEE, a student-run software engineering centre, where we are building a knowledge base on working with coding agents.",
    "I like hard problems, rooms where I am slightly out of my depth, and work that has to survive contact with real users.",
  ],
  links: {
    email: "h.bhatt@tum.de",
    github: "https://github.com/harsxul",
    linkedin: "https://www.linkedin.com/in/harsxul/",
  },
};

/* the tagline buttons in the hero, which drive the 3D scene beside it */
export const stages = [
  { key: "physics", note: "a crystal lattice, fixed and periodic" },
  { key: "computation", note: "the same matter, discretised onto a grid" },
  { key: "AI", note: "and again, in the shape an embedding takes" },
];

/*
  Cities on the globe.

  `tone` only changes how bright the marker is drawn: "work" for places tied to
  studying or a job, "trip" for everywhere else. No claims beyond that.

  `link` is the city this one is drawn back to, so the map is a connected route
  rather than a scatter of dots. It reads as "where I was when this happened":
  the exchange, the internships and the research all hang off Mumbai, the
  European trips hang off Munich. Almora is the root and has no link.
*/
export const places = [
  {
    city: "Almora",
    where: "Uttarakhand, India",
    years: "home",
    tone: "work",
    lat: 29.6,
    lon: 79.66,
    title: "The hills I grew up in",
    body:
      "A small village in the Kumaon foothills, and Haldwani down in the valley. Power cuts were normal and the nearest lab was a long way off, which is a decent way to learn to build things out of whatever is in the room.",
  },
  {
    city: "Haldwani",
    where: "Uttarakhand, India",
    years: "home",
    tone: "work",
    link: "Almora",
    lat: 29.22,
    lon: 79.51,
    title: "Where school happened",
    body:
      "The town at the edge of the hills. Everything before university, and still the place I mean when I say I am going home.",
  },
  {
    city: "Delhi",
    where: "India",
    years: "—",
    tone: "trip",
    link: "Haldwani",
    lat: 28.61,
    lon: 77.21,
    title: "Delhi",
    body: "The usual waypoint. Most journeys out of the hills start or end here.",
  },
  {
    city: "Mumbai",
    where: "IIT Bombay",
    years: "2021—25",
    tone: "work",
    link: "Delhi",
    lat: 19.08,
    lon: 72.88,
    title: "Engineering physics, and a way into computing",
    body:
      "Four years of physics, and a slow discovery that the problems I liked were the ones that needed a solver. A thesis on physics-informed models for desalination, and a simulation tool that fed real lab experiments.",
    stat: "IIT Bombay's top undergraduate research award",
  },
  {
    city: "Bangalore",
    where: "India",
    years: "—",
    tone: "trip",
    link: "Mumbai",
    lat: 12.97,
    lon: 77.59,
    title: "Bangalore",
    body: "Family, and the city everyone I studied with seems to end up in.",
  },
  {
    city: "Pune",
    where: "Searce",
    years: "2025",
    tone: "work",
    link: "Mumbai",
    lat: 18.52,
    lon: 73.86,
    title: "Shipping AI for enterprises",
    body:
      "A stretch as an AI engineer on the product and R&D team: voice agents, clinical-trial entity extraction, and a phishing-detection tool that went out with proper CI behind it.",
  },
  {
    city: "Daejeon",
    where: "KAIST, South Korea",
    years: "2023",
    tone: "work",
    link: "Mumbai",
    lat: 36.35,
    lon: 127.38,
    title: "An exchange semester, and a cleanroom",
    body:
      "Nanofabrication in a quantum-devices lab: five graphene transistors built and measured by hand. Also a semester helping other international students land, which taught me more about explaining things than any course did.",
    stat: "5 devices · 10,000 cm²/V·s mobility",
  },
  {
    city: "Tokyo",
    where: "Japan",
    years: "—",
    tone: "trip",
    link: "Daejeon",
    lat: 35.68,
    lon: 139.69,
    title: "Tokyo",
    body: "A long-standing pull toward the language, the food and the trains, finally acted on.",
  },
  {
    city: "Osaka",
    where: "Japan",
    years: "—",
    tone: "trip",
    link: "Tokyo",
    lat: 34.69,
    lon: 135.5,
    title: "Osaka",
    body: "Louder, warmer, better food. The half of the trip I talk about most.",
  },
  {
    city: "Toronto",
    where: "Unmodal Research",
    years: "2023",
    tone: "work",
    link: "Mumbai",
    lat: 43.65,
    lon: -79.38,
    title: "A software internship in Ontario",
    body:
      "Building LLM-integrated web tools, back when wiring a language model into a product still felt like a research question.",
  },
  {
    city: "Bloomington",
    where: "Indiana University",
    years: "2024",
    tone: "work",
    link: "Mumbai",
    lat: 39.17,
    lon: -86.53,
    title: "Machine learning for quantum materials",
    body:
      "Predicting metal-insulator transitions from electronic-structure features, with a group spanning Indiana, Northwestern and MIT. My first co-authored paper came out of it.",
    stat: "arXiv:2404.08653",
  },
  {
    city: "Munich",
    where: "TUM · UVC Partners",
    years: "2025—now",
    tone: "work",
    link: "Mumbai",
    lat: 48.14,
    lon: 11.58,
    title: "Where the threads meet",
    body:
      "A master's in Computational Science and Engineering, a lab project on patient representations, and building the data and AI layer at a venture fund. Physics, computation and AI finally in the same week.",
  },
  {
    city: "Berlin",
    where: "UVC Partners",
    years: "2025—now",
    tone: "work",
    link: "Munich",
    lat: 52.52,
    lon: 13.4,
    title: "The other half of the fund",
    body:
      "The fund runs out of Munich and Berlin, so much of what I ship is used by people at the other end of that line.",
  },
  {
    city: "Paris",
    where: "Y Combinator Startup School · Artefact",
    years: "2026",
    tone: "work",
    link: "Munich",
    lat: 48.86,
    lon: 2.35,
    title: "Startup school, and a consulting sprint",
    body:
      "Y Combinator's Startup School, which is where a lot of my instinct for scoping a product came from. Also a project week with a data and AI consultancy headquartered here: five days, one European manufacturer, and my share of the risk and cost modelling.",
  },
  {
    city: "Lisbon",
    where: "HackMeridian",
    years: "2026",
    tone: "work",
    link: "Munich",
    lat: 38.72,
    lon: -9.14,
    title: "A 48-hour hackathon",
    body:
      "Two days on the Stellar network with two teammates, building a working demo of payroll for companies whose contractors live abroad: one treasury in a dollar stablecoin on a test network, where the treasury contract itself caps what the payroll key can pay out in a day. My part was the treasury, its spending policy and the payroll engine behind it.",
    stat: "3 people · 48 hours",
  },
  {
    city: "Vienna",
    where: "Austria",
    years: "—",
    tone: "trip",
    link: "Munich",
    lat: 48.21,
    lon: 16.37,
    title: "Vienna",
    body:
      "Four hours from Munich by train, which is the whole argument for being based in central Europe: the next place worth seeing is always a morning away.",
  },
];

/* papers, newest first */
export const papers = [
  {
    venue: "arXiv preprint",
    year: "2024",
    title:
      "Accelerating Discovery of Metal-Insulator Transition Compounds Using Physics-Informed Machine Learning",
    authors:
      "A. Georgescu, P. Ren, H. Bhatt, C. Karpovich, B. Samanta, E. Olivetti, J. M. Rondinelli",
    note: "Electronic-structure features, physics-informed feature engineering, and SHAP to explain what actually drives the transition.",
    href: "https://arxiv.org/abs/2404.08653",
    hrefLabel: "arXiv:2404.08653",
  },
  {
    venue: "Under peer review",
    year: "2025",
    title:
      "Predictive Modeling of Capacitive Deionization using Physics-Informed Machine Learning",
    authors: "H. Bhatt, J. De, S. Shukla, P. Kumar",
    note: "The bachelor thesis work: physics-informed networks for ion transport, and a simulation tool that fed real lab-scale experiments.",
  },
];

/*
  The things that are not research and not a job, but say the most about how I
  work. Each one gets a line, not a paragraph.
*/
export const beyond = [
  {
    kicker: "Shaping",
    title: "How student teams learn to build with coding agents",
    where: "CSEE Education Task Force, TUM · 2026—now",
    body:
      "CSEE is a student-run centre at TUM where teams build real software for industry partners. I am on its Education Task Force, and our first project is a knowledge base on working with coding agents: planning, architecture, review, testing. My part is the pipeline that finds and scores new sources for the weekly digest, and a lookup server that lets a student's own agent consult the guide and ask them to explain a change before they commit it.",
    stat: "Weekly digest · public lookup server",
  },
  {
    kicker: "Teaching",
    title: "Explaining AI to people who did not ask for it",
    where: "TUM Center of Key Competencies · 2026",
    body:
      "I ran AI-literacy sessions for students and built workshop material for faculty across the university, as a certified AI Guide. It is the best test I know of whether you actually understand something.",
    stat: "Sessions across TUM · faculty workshops",
  },
  {
    kicker: "Leading",
    title: "Solar-powered airships",
    where: "Institute Technical Council, IIT Bombay · 2022—25",
    body:
      "I started as the solar engineer and ended up managing a 40-person interdisciplinary team building autonomous solar airships, aimed at a 6,000 km crossing. Most of the job was not engineering: it was keeping mechanical, electrical and software people pointed at the same milestone.",
    stat: "40 people · over two years",
  },
  {
    kicker: "Building",
    title: "A child-safety wearable",
    where: "Pre-incubated at SINE, IIT Bombay · 2024",
    body:
      "Co-founded, pre-incubated with a small grant, and taken through real customer discovery across five cities. It did not become a company, and the discipline of talking to fifty strangers about a product stayed with me.",
    stat: "5 cities · 50+ conversations",
  },
];

/*
  The photo wall. `span` is chosen to match each photo's own aspect ratio, so
  nothing gets letterboxed: "wide" is two columns, "tall" is two rows, "big" is
  both, empty is a single cell. `focus` is the CSS object-position, so a standing
  subject keeps their head and a low subject (a bike) keeps its wheels.
  Captions are stories, not filenames.
*/
export const photos = [
  {
    slug: "award",
    span: "big",
    focus: "50% 42%",
    alt: "Receiving a degree on stage at a university convocation",
    title: "The handshake at the end of four years",
    story:
      "Four years of engineering physics, a thesis on physics-informed models, and one very short walk across a stage to collect the proof of it. Worth including because the walk was the easy part.",
  },
  {
    slug: "yc-paris",
    span: "wide",
    focus: "30% 50%",
    alt: "Standing beside Y Combinator Startup School signage in Paris",
    title: "Startup school, Paris",
    story:
      "Y Combinator's Startup School. Two days of people explaining, very plainly, why most of what you are building does not matter yet. I took more notes here than in some semesters.",
  },
  {
    slug: "yc-wifi",
    span: "tall",
    focus: "50% 45%",
    alt: "A red poster showing the wifi network and password for the event",
    title: "The most photographed poster in the room",
    story:
      "Proof that the most important artefact at any conference is the wifi password. I am including it because it is the honest souvenir.",
  },
  {
    slug: "optics",
    span: "",
    focus: "50% 45%",
    alt: "Aligning components on an optical bench in a laboratory",
    title: "Aligning optics, badly, for hours",
    story:
      "The part of research that never makes it into the paper: a bench, a mount, and an afternoon of nudging things a fraction of a millimetre until the signal shows up.",
  },
  {
    slug: "cleanroom",
    span: "tall",
    focus: "50% 38%",
    alt: "Working with device samples on a foil-covered lab bench",
    title: "Five transistors, built by hand",
    story:
      "The quantum devices lab in Daejeon. Graphene field-effect transistors, fabricated and measured one at a time, around 10,000 cm²/V·s. Tweezers, patience, and a lot of ruined samples first.",
  },
  {
    slug: "poster",
    span: "tall",
    focus: "50% 32%",
    alt: "Holding a certificate in front of a research poster",
    title: "Defending a poster, badly at first",
    story:
      "The first time I had to explain my own research to strangers who were not obliged to be kind about it. I got better after this.",
  },
  {
    slug: "blackboard",
    span: "",
    focus: "50% 50%",
    alt: "Teaching at a blackboard covered in equations",
    title: "Chalk still beats slides",
    story:
      "If you cannot get it onto a blackboard in front of people who will ask why, you probably do not understand it yet.",
  },
  {
    slug: "bike",
    span: "tall",
    focus: "50% 58%",
    alt: "A motorcycle parked on a pine-forest road in the hills",
    title: "The correct number of wheels",
    story:
      "Two. I will take a longer route on a bike over a shorter one in anything else, every time, and most of my good ideas have arrived somewhere on a road like this.",
  },
  {
    slug: "ridge",
    span: "tall",
    focus: "50% 45%",
    alt: "Standing on a hill road above a green valley",
    title: "Home, from above",
    story:
      "The Kumaon hills. This is the landscape that set my default idea of what a good day looks like.",
  },
  {
    slug: "roadtrip",
    span: "tall",
    focus: "50% 62%",
    alt: "A motorcycle on an empty mountain road",
    title: "The long way round",
    story: "Uttarakhand, two wheels, no particular schedule.",
  },
  {
    slug: "glass",
    span: "tall",
    focus: "50% 42%",
    alt: "A tall stained-glass window seen from below",
    title: "Someone's life work, in glass",
    story:
      "Look up long enough in these places and the engineering starts showing through the art.",
  },
  {
    slug: "eiffel",
    span: "tall",
    focus: "50% 45%",
    alt: "The Eiffel Tower during a fireworks display",
    title: "Paris, showing off",
    story: "Right place, right night, no plan whatsoever.",
  },
  {
    slug: "torii",
    span: "tall",
    focus: "50% 50%",
    alt: "A tunnel of vermillion torii gates",
    title: "Ten thousand gates",
    story:
      "Kyoto. A long-standing interest in Japan, finally acted on: the language, the food, and how carefully things are made.",
  },
  {
    slug: "mask",
    span: "tall",
    focus: "50% 50%",
    alt: "A lacquered Japanese Hannya mask lit in the dark",
    title: "Bought a mask, regret nothing",
    story:
      "A Hannya mask, which traditionally represents a jealous demon. It now watches me work, which feels about right.",
  },
  {
    slug: "panda",
    span: "tall",
    focus: "50% 34%",
    alt: "Two friends wearing novelty animal hats in a toy shop",
    title: "Dignity, temporarily suspended",
    story:
      "Somewhere in Korea, in a shop full of things nobody needs. This is the version of me my friends would insist on putting on a website.",
  },
  {
    slug: "dinner",
    span: "tall",
    focus: "50% 40%",
    alt: "Eating with a friend at a restaurant",
    title: "Feeding people, or being fed",
    story:
      "Most of what I remember about a place is who I ate with. Everything else is a photograph of a building.",
  },
  {
    slug: "students",
    span: "",
    focus: "50% 45%",
    alt: "A group of international students working around a table",
    title: "Five hundred people, thirty nationalities",
    story:
      "Running events for international students in Korea. The logistics were the easy half; the useful half was learning how many ways a room can misunderstand one sentence.",
  },
  {
    slug: "stadium",
    span: "tall",
    focus: "50% 38%",
    alt: "A packed stadium on a bright afternoon",
    title: "Sport is the fastest way into a country",
    story:
      "You learn more in two hours in a stadium than in a week of being shown around.",
  },
  {
    slug: "starry",
    span: "",
    focus: "50% 50%",
    alt: "A figure silhouetted against a projected Van Gogh painting",
    title: "Standing inside a painting",
    story: "An immersive exhibit that was mostly an excuse to be very still for an hour.",
  },
  {
    slug: "tokyo",
    span: "wide",
    focus: "50% 50%",
    alt: "Tokyo skyline at dusk",
    title: "Tokyo, from up high",
    story: "The clearest example I have seen of a city that is enormous and quiet at once.",
  },
  {
    slug: "deodar",
    span: "tall",
    focus: "50% 40%",
    alt: "Walking through a deodar forest",
    title: "Deodar, and nothing else to listen to",
    story: "Twenty minutes uphill from where I grew up. Still where I go to think.",
  },
  {
    slug: "clouds",
    span: "",
    focus: "50% 32%",
    alt: "Standing on a hilltop above a bank of clouds",
    title: "Above the weather",
    story: "Walked up in fog, came out above it. That happens more often than you would think.",
  },
  {
    slug: "dog",
    span: "",
    focus: "50% 50%",
    alt: "Sitting on a veranda with a dog",
    title: "Non-negotiable",
    story: "Every trip home involves this. He is not interested in my research.",
  },
];

/* what I do when I am not doing any of the above */
export const offClock = [
  {
    kicker: "Sport",
    title: "Four nights a week, badly and happily",
    body:
      "Kickboxing and jiu-jitsu at the university sports centre, badminton whenever I can find a partner, football with whoever is on the pitch. I played volleyball seriously enough to make an inter-university squad, and picked up a silver in badminton at an international sports festival in Korea, which I mention more often than the result deserves.",
  },
  {
    kicker: "Outside",
    title: "Hills, and the long way round",
    body:
      "I grew up in the Himalayan foothills, so walking uphill for hours is my idea of a rest. In Munich that has turned into Alps at the weekend, and the strong opinion that any city is best understood on foot at an unreasonable hour.",
  },
  {
    kicker: "Kitchen",
    title: "Cooking, mostly for other people",
    body:
      "Dal the way it is made at home, and an ongoing project to reverse-engineer everything I ate in Korea and Japan. Feeding people is the cheapest way to make a new city feel like somewhere you live.",
  },
  {
    kicker: "Else",
    title: "Japanese, board games, and one short film",
    body:
      "I am learning Japanese, slowly and mostly out of stubbornness, after a trip that made the writing system feel worth the trouble. Otherwise: board games with anyone who will sit still, recreational mathematics for no productive reason, and a short film I directed at university that somehow found ten thousand viewers.",
  },
];

export const ticker = [
  "physics-informed models",
  "honest baselines",
  "leakage audits",
  "solvers",
  "clean pipelines",
  "scientific computing",
  "kickboxing",
  "jiu-jitsu",
  "badminton",
  "日本語, slowly",
  "chai > coffee",
  "board games",
  "Himalayan roots",
  "German, slowly (A2 → B1)",
];

export const now = [
  "Revising a paper on patient representation learning for resubmission",
  "Building transcript-intelligence infrastructure at a Munich VC fund",
  "Building a knowledge base on coding agents for student teams at TUM",
  "Kickboxing, jiu-jitsu, and German B1, in roughly that order of progress",
];

export const stats = [
  { label: "Papers", value: "2" },
  {
    label: "Awards",
    value: "Undergraduate research award · Deutschlandstipendium · Charpak scholarship shortlist",
  },
  { label: "Domains", value: "Health · Materials · Water · Venture" },
];

export const filters = [
  { id: "all", label: "All" },
  { id: "research", label: "Research" },
  { id: "ml", label: "Applied ML" },
  { id: "systems", label: "Systems" },
];

export const projects = [
  {
    title: "Patient representation learning",
    kicker: "2026 · TUM Data Innovation Lab × Helmholtz Munich",
    groups: ["research", "ml"],
    metric: "11",
    metricLabel: "clinical targets, one encoder",
    tags: ["Transformers", "Tabular", "NHANES", "Benchmarking"],
    summary:
      "One shared patient encoder, many clinical tasks, on large tabular health-survey data.",
    detail:
      "We build transformer-based patient representations from NHANES (2011 to 2023) so that a single encoder transfers across clinical prediction tasks instead of training one model per disease. I own the evaluation and benchmark infrastructure: leakage-checked baselines (XGBoost, FT-Transformer, TabPFN) with bootstrap confidence intervals and isotonic calibration, an AST-based automated leakage detector merged into the team repository, structured-missingness analysis feeding the encoder's multi-state missingness design, and a feature-token encoder built on biomedical language-model embeddings. The honest headline: a well-tuned gradient-boosted baseline is still the bar to beat, and the value of the shared encoder is reusability and robustness rather than a per-task win.",
    links: [{ label: "Code", href: "https://github.com/harsxul/SGMET" }],
  },
  {
    title: "Physics-informed ML for capacitive deionization",
    kicker: "2024 to 2025 · Bachelor thesis, IIT Bombay",
    groups: ["research", "ml"],
    metric: "0.97",
    metricLabel: "R², transport benchmark",
    tags: ["PINNs", "Electrochemistry", "MATLAB"],
    summary:
      "Physics-informed neural networks for ion transport in desalination electrodes.",
    detail:
      "Capacitive deionization desalinates water by adsorbing ions into charged porous electrodes, and modelling it well means respecting the physics: transport equations, adsorption isotherms, electrode geometry. My thesis combined physical equations with machine learning: physics-informed neural networks for ion transport, physics-informed feature engineering for predictive performance models, and a MATLAB simulation tool that supported optimisation of real lab-scale experiments. It was recognised with IIT Bombay's highest award for undergraduate research. Manuscript under peer review.",
    links: [],
  },
  {
    title: "Machine learning for quantum materials",
    kicker: "2024 · Indiana University, with Northwestern and MIT",
    groups: ["research", "ml"],
    metric: "arXiv",
    metricLabel: "2404.08653",
    tags: ["Materials discovery", "SHAP", "Electronic structure"],
    summary:
      "Predicting metal-insulator transition compounds and their transition temperatures.",
    detail:
      "A machine learning pipeline for accelerating discovery of metal-insulator transition compounds, combining electronic structure calculations with physics-informed feature engineering and SHAP-based interpretation of what actually drives the transition. Co-authored preprint with A. Georgescu, P. Ren, C. Karpovich, B. Samanta, E. Olivetti, and J. M. Rondinelli.",
    links: [
      { label: "Read the preprint", href: "https://arxiv.org/abs/2404.08653" },
    ],
  },
  {
    title: "Investment-intelligence infrastructure",
    kicker: "2025 to now · UVC Partners",
    groups: ["systems"],
    metric: "0",
    metricLabel: "facts stored without provenance",
    tags: ["Python", "Postgres", "LLM extraction", "MCP"],
    summary:
      "Turning unstructured deal material into a queryable, source-linked knowledge graph.",
    detail:
      "I build the data and AI layer behind investment decisions at a B2B venture fund: connectors and ingestion pipelines for meeting transcripts and documents, an extraction service that turns them into provenance-linked facts, canonical SQL views exposing deal coverage and per-call trajectories, and MCP tooling so the team can query all of it from an assistant. The constraints are the interesting part: fail-closed anchoring so nothing lands unattributed, deduplication by content hash, and contradiction flagging when new evidence disagrees with what is already stored.",
    links: [],
  },
  {
    title: "Nomad Vault",
    kicker: "2026 · HackMeridian, Lisbon",
    groups: ["systems"],
    metric: "48h",
    metricLabel: "to a working testnet demo",
    tags: ["Stellar", "Smart accounts", "Stablecoin payroll", "Node", "React"],
    summary:
      "Payroll for contractors abroad, with the daily spending limit enforced by the treasury contract itself.",
    detail:
      "Built in 48 hours with two teammates at a hackathon on the Stellar network. A company keeps one stablecoin treasury in a smart account and pays contractors abroad from it, each into a vault the contractor owns. My part was the smart-account treasury, its spending policy and the payroll engine that pays through it. The server pays with an operator key that the treasury contract caps at a daily limit, so a payment over the limit is refused on-chain and waits for an admin signature, instead of depending on our code to behave. Payment history is read back from on-chain events, not from our database. The smart account and the spending-limit policy are existing OpenZeppelin contracts: we deployed a treasury from them and configured its payroll rule, and wrote neither. It is a demo: test network, throwaway keys, the admin signing from the same server, and private payments, built on an existing zero-knowledge pool, that only ran on a second test network.",
    links: [
      { label: "Demo", href: "https://harsxul.github.io/nomad-vault/" },
      { label: "Code", href: "https://github.com/harsxul/nomad-vault" },
    ],
  },
  {
    title: "ECG arrhythmia classification",
    kicker: "2024 · IIT Bombay",
    groups: ["ml"],
    metric: "2",
    metricLabel: "public ECG benchmarks",
    tags: ["CNN-LSTM", "PTB-XL", "MIT-BIH", "PyTorch"],
    summary:
      "End-to-end deep learning from raw waveform to evaluated classifier.",
    detail:
      "Signal preprocessing and beat segmentation, a CNN-LSTM architecture capturing both morphology and rhythm, and class-imbalance-aware evaluation reporting precision, recall, and F1 per class rather than accuracy alone. Built on PTB-XL and MIT-BIH, the two standard public ECG corpora.",
    links: [],
  },
  {
    title: "Graph-RAG for tender automation",
    kicker: "2025 · Prototype",
    groups: ["systems"],
    metric: "Neo4j",
    metricLabel: "graph-grounded retrieval",
    tags: ["Neo4j", "FastAPI", "RAG"],
    summary: "Retrieval over tender documents where every answer keeps its source.",
    detail:
      "A prototype that parses tender documents into a Neo4j knowledge graph and serves graph-grounded retrieval through a FastAPI service, so a generated answer stays traceable to the clause it came from instead of to a vector-similarity guess.",
    links: [],
  },
];

export const skills = [
  {
    group: "Scientific ML",
    items: [
      "Physics-informed neural networks",
      "Numerical methods",
      "Simulation",
      "Calibration and uncertainty",
    ],
  },
  {
    group: "Machine learning",
    items: [
      "PyTorch",
      "Transformers",
      "XGBoost",
      "scikit-learn",
      "Benchmark design",
      "Leakage auditing",
    ],
  },
  {
    group: "Data and systems",
    items: [
      "Python",
      "SQL",
      "Postgres",
      "MongoDB",
      "Google Cloud",
      "Docker",
      "FastAPI",
      "MCP servers",
    ],
  },
  {
    group: "Languages",
    items: [
      "English",
      "Hindi",
      "German (A2, B1 in progress)",
      "Japanese (beginner)",
      "C++",
      "MATLAB",
    ],
  },
];

export const timeline = [
  { when: "2025 to now", what: "Data & AI Engineer", where: "UVC Partners, Munich" },
  {
    when: "2025 to now",
    what: "M.Sc. Computational Science and Engineering",
    where: "TUM, Munich",
  },
  { when: "2026 to now", what: "Education Task Force", where: "CSEE, TUM" },
  { when: "2026", what: "AI Guide and AI Tutor", where: "TUM Center of Key Competencies" },
  { when: "2021 to 2025", what: "B.Tech Engineering Physics", where: "IIT Bombay" },
  {
    when: "2023",
    what: "Exchange semester, nanofabrication research",
    where: "KAIST, South Korea",
  },
];
