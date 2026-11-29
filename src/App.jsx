import { useEffect, useState } from "react";

const projects = [
  { id:"01", type:"HARDWARE", status:"Bench prototype development", active:true, name:"QBL-Node", subtitle:"Quantitative blood-loss measurement system", description:"A developing measurement platform exploring practical ways to quantify blood loss. Current work is focused on bench-level engineering and verification.", art:"blood", tag:"QUANTITATIVE MEASUREMENT" },
  { id:"02", type:"INTELLIGENCE", status:"Research development", name:"NeuroSignal AI", subtitle:"Intelligent neurological signal research", description:"Research into computational methods for analysing neurological signals and exploring meaningful patterns.", art:"neuro", tag:"BIOSIGNAL ANALYSIS" },
  { id:"03", type:"QUALITY", status:"Concept / feasibility", name:"NeoLight QA", subtitle:"Light-based quality assurance concept", description:"An early exploration of accessible measurement and quality-assurance approaches for light-based healthcare technologies.", art:"light", tag:"LIGHT-BASED QA" },
  { id:"04", type:"MONITORING", status:"Concept / feasibility", name:"FlowSentinel", subtitle:"Flow monitoring and alert concept", description:"A concept-stage investigation into monitoring flow-related parameters and communicating abnormal conditions.", art:"flow", tag:"SYSTEM MONITORING" },
  { id:"05", type:"SAFETY", status:"Concept / research", name:"OxyGuard", subtitle:"Oxygen and safety research concept", description:"Early-stage research into sensing, monitoring and safety-oriented system design.", art:"oxygen", tag:"SAFETY-FOCUSED SENSING" },
  { id:"06", type:"DEVICE SUPPORT", status:"Concept / feasibility", name:"MedCheck Node", subtitle:"Medical equipment check concept", description:"A concept for supporting structured equipment checks, status capture and maintenance workflows.", art:"med", tag:"DEVICE STATUS & CHECKS" },
];

const research = [
  ["R / 01","Fetal NeuroCard AI","Exploratory fetal cardiac and neurological signal analysis."],
  ["R / 02","NeuroGen Variant Explorer","Research tooling for exploring neurogenomic variation and evidence."],
  ["R / 03","Digital Neurological Biomarkers","Investigating measurable digital features for neurological research."],
  ["R / 04","Integrated Biological Intelligence","Long-horizon research across signals, data and biomedical systems."],
];

function Brand() {
  return <a className="brand" href="#home" aria-label="AFYRA home"><img src="/afyra-mark.svg" alt="" /><span>AFYRA<small>BIOMEDICAL SYSTEMS</small></span></a>;
}

function Header() {
  const [open,setOpen] = useState(false);
  const links = [["Platform","#platform"],["Portfolio","#portfolio"],["Research","#research"],["Engineering","#approach"]];
  return <header className="site-header"><Brand />
    <button className="menu-toggle" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open ? "×" : "☰"}</button>
    <nav className={open ? "main-nav open" : "main-nav"} aria-label="Main navigation">
      {links.map(([label,href])=><a key={href} href={href} onClick={()=>setOpen(false)}>{label}</a>)}
      <a className="nav-cta" href="#contact" onClick={()=>setOpen(false)}>Connect</a>
    </nav>
  </header>;
}

function ProjectCard({project}) {
  return <article className="project">
    <div className="project-top"><span className="project-number">{project.id} / {project.type}</span><span className={project.active ? "status status-active" : "status"}>{project.status}</span></div>
    <div className={`project-art ${project.art}`} aria-hidden="true">
      {project.art==="blood" && <><div className="device-ring"/><div className="device-center">QBL<small>NODE</small></div></>}
      {project.art==="neuro" && <div className="neuro-lines"/>}
      {project.art==="light" && <div className="light-beam"/>}
      {project.art==="flow" && <div className="flow-wave"/>}
      {project.art==="oxygen" && <div className="oxygen-orb">O₂</div>}
      {project.art==="med" && <div className="med-cross">+</div>}
      <span className="art-caption">{project.tag}</span>
    </div>
    <div className="project-info"><div><h3>{project.name}</h3><p>{project.subtitle}</p></div><span className="arrow" aria-hidden="true">↗</span></div>
    <p className="project-description">{project.description}</p>
  </article>;
}

function App() {
  const [apiStatus,setApiStatus] = useState("checking");
  // Health check is informational; failure does not block the public website.
  useEffect(() => {
    let mounted = true;
    fetch("/api/health")
      .then(response => response.ok ? response.json() : Promise.reject(new Error("Health check failed")))
      .then(() => { if (mounted) setApiStatus("online"); })
      .catch(() => { if (mounted) setApiStatus("unavailable"); });
    return () => { mounted = false; };
  }, []);
  return <>
    <Header />
    <main>
      <section className="hero" id="home">
        <div className="hero-grid"/>
        <div className="hero-content">
          <p className="eyebrow"><span className="pulse"/> BIOMEDICAL ENGINEERING · RESEARCH · TECHNOLOGY</p>
          <h1>Engineering intelligence<br/><em>for human health.</em></h1>
          <p className="hero-copy">We are building practical biomedical technologies at the intersection of engineering, data and human-centred design — one testable system at a time.</p>
          <div className="hero-actions"><a className="button button-primary" href="#portfolio">Explore our work <span>↗</span></a><a className="text-link" href="#approach">How we engineer <span>→</span></a></div>
          <div className="hero-note"><span className="note-line"/>Research-led. Evidence-driven. Built responsibly.</div>
        </div>
        <div className="hero-visual" aria-label="Abstract biomedical signal illustration">
          <div className="orbit orbit-one"/><div className="orbit orbit-two"/>
          <div className="core"><div className="core-inner"><span>AF</span><small>BIOMEDICAL<br/>SYSTEMS</small></div></div>
          <svg className="signal" viewBox="0 0 520 180" role="img" aria-label="Abstract signal waveform"><path d="M0 94 H90 L112 94 L130 75 L149 112 L172 20 L198 151 L220 94 H288 L308 94 L327 70 L345 112 L366 47 L384 94 H520"/></svg>
          <span className="visual-label label-top">SIGNAL INTELLIGENCE <b>01</b></span><span className="visual-label label-bottom">ENGINEERED FOR IMPACT <b>02</b></span>
        </div><div className="hero-index">01 <span>/</span> 04</div>
      </section>
      <div className="ticker"><div>BIOMEDICAL DEVICES <i>✳</i> INTELLIGENT SYSTEMS <i>✳</i> CLINICAL ENGINEERING <i>✳</i> RESEARCH & DEVELOPMENT <i>✳</i></div></div>

      <section className="section intro" id="platform">
        <div className="section-kicker">01 — THE PLATFORM</div>
        <div className="intro-layout"><h2>Better health technology begins with <em>better engineering.</em></h2><div className="intro-text"><p>AFYRA Biomedical Systems is an emerging biomedical technology initiative focused on translating meaningful healthcare challenges into measurable engineering problems, testable prototypes and responsible innovation.</p><p>Our work brings hardware, software, data and systems thinking into a shared development platform. We prioritise technical credibility over premature claims.</p><a className="under-link" href="#approach">Our engineering principles <span>↗</span></a></div></div>
        <div className="principles">{[["01","Problem first","Start with a clearly defined need, user and operating context."],["02","Evidence always","Document requirements, design decisions, tests and limitations."],["03","Responsible by design","Build safety, usability and risk controls into the development process."]].map(([n,t,d])=><article key={n}><span>{n}</span><h3>{t}</h3><p>{d}</p></article>)}</div>
      </section>

      <section className="section portfolio" id="portfolio">
        <div className="section-kicker">02 — DEVELOPMENT PORTFOLIO</div>
        <div className="section-heading"><div><h2>From early concepts<br/>to <em>testable systems.</em></h2></div><p>Our portfolio is organised by development maturity. Each project advances through defined technical gates — not marketing milestones.</p></div>
        <div className="portfolio-grid">{projects.map(p=><ProjectCard key={p.id} project={p}/>)}</div>
        <p className="portfolio-footnote">Development labels describe internal project maturity, not clinical validation, regulatory approval or readiness for patient use.</p>
      </section>

      <section className="section research" id="research">
        <div className="section-kicker">03 — RESEARCH FRONTIERS</div>
        <div className="research-layout"><div><h2>Exploring the next layer of <em>biological intelligence.</em></h2><p className="research-lead">Our research programme explores how biological signals, computational methods and responsible data practices can inform future biomedical systems.</p></div><div className="research-list">{research.map(([n,t,d])=><article key={n}><span>{n}</span><div><h3>{t}</h3><p>{d}</p></div><b>↗</b></article>)}</div></div>
      </section>

      <section className="section approach" id="approach">
        <div className="section-kicker">04 — ENGINEERING METHOD</div>
        <div className="section-heading"><div><h2>Progress through<br/><em>proof, not promises.</em></h2></div><p>Every project follows a repeatable development pathway. The output of each stage is evidence that informs the next decision.</p></div>
        <div className="stages">{[["01","Understand","Need, users, context and constraints."],["02","Specify","Requirements, interfaces and acceptance criteria."],["03","Explore","Architecture, feasibility and risk analysis."],["04","Prototype","Build a controlled, documented proof of concept."],["05","Verify","Test against specifications and record results."],["06","Validate","Evaluate intended use with appropriate oversight."]].map(([n,t,d])=><article key={n}><span>{n}</span><h3>{t}</h3><p>{d}</p></article>)}</div>
        <div className="safety-note"><span className="safety-icon">+</span><div><strong>Safety is an engineering requirement.</strong><p>AFYRA projects are at different stages of research and development. No product on this website is represented as clinically validated, approved for medical use or a substitute for professional healthcare.</p></div></div>
      </section>

      <section className="section contact" id="contact"><div className="contact-glow"/><div className="section-kicker">05 — COLLABORATE WITH US</div><div className="contact-content"><h2>Let's engineer what<br/><em>healthcare needs next.</em></h2><p>We welcome thoughtful conversations with researchers, engineers, clinicians, institutions and potential development partners.</p><a className="button button-light" href="https://github.com/demoivresphenomenal-pixel/afyra-biomedical-systems.-I" target="_blank" rel="noreferrer">View our development repository <span>↗</span></a><small>Direct contact details will be published once the official communication channels are established.</small></div><div className="contact-mark">AFYRA<span>BIOMEDICAL SYSTEMS</span></div></section>
    </main>
    <footer className="footer"><a className="footer-brand" href="#home">AFYRA<span>BIOMEDICAL SYSTEMS</span></a><p>Engineering Intelligence for Human Health.</p><span>© {new Date().getFullYear()} AFYRA Biomedical Systems · Development-stage initiative</span><span className="api-indicator" title="Backend health endpoint status">API: {apiStatus}</span></footer>
  </>;
}

export default App;