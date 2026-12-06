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
  const links = [["Platform","#platform"],["Portfolio","#portfolio"],["OP-007 Lab","/op007/"],["Research","#research"],["Engineering","#approach"],["Knowledge Hub","#knowledge"],["Journal","#journal"]];
  return <header className="site-header"><Brand />
    <button className="menu-toggle" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open ? "×" : "☰"}</button>
    <nav className={open ? "main-nav open" : "main-nav"} aria-label="Main navigation">
      {links.map(([label,href])=><a key={href} href={href} onClick={()=>setOpen(false)}>{label}</a>)}
      <a className="nav-cta" href="#contact" onClick={()=>setOpen(false)}>Connect</a>
    </nav>
  </header>;
}

function ProjectCard({project,onOpen}) {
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
    <p className="project-description">{project.description}</p><button className="project-detail-button" onClick={()=>onOpen(project)}>View project brief <span>→</span></button>
  </article>;
}

function App() {
  const [apiStatus,setApiStatus] = useState("checking");
  const [selectedProject,setSelectedProject] = useState(null);
  const [projectSearch,setProjectSearch] = useState("");
  const [docFilter,setDocFilter] = useState("All");
  // Health check is informational; failure does not block the public website.
  useEffect(() => {
    let mounted = true;
    fetch("/api/health")
      .then(response => response.ok ? response.json() : Promise.reject(new Error("Health check failed")))
      .then(() => { if (mounted) setApiStatus("online"); })
      .catch(() => { if (mounted) setApiStatus("unavailable"); });
    return () => { mounted = false; };
  }, []);
  const filteredProjects = projects.filter(p => (p.name+" "+p.type+" "+p.description).toLowerCase().includes(projectSearch.toLowerCase()));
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
        <label className="project-search">Search projects<input type="search" placeholder="Search by project, type or keyword…" value={projectSearch} onChange={e=>setProjectSearch(e.target.value)} aria-label="Search projects"/></label><div className="portfolio-grid">{filteredProjects.map(p=><ProjectCard key={p.id} project={p} onOpen={setSelectedProject}/>)}</div>{filteredProjects.length===0&&<p className="empty-state">No matching projects. Try another search term.</p>}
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
        <div className="stage-tracker"><div className="tracker-head"><div><h3>Portfolio maturity snapshot</h3><p>Indicative stage assignments; confirm against engineering records before treating as formal status.</p></div><span>6 hardware initiatives</span></div>{[["QBL-Node",3,"Bench prototype development"],["NeuroSignal AI",2,"Research development"],["NeoLight QA",0,"Concept / feasibility"],["FlowSentinel",0,"Concept / feasibility"],["OxyGuard",0,"Concept / research"],["MedCheck Node",0,"Concept / feasibility"]].map(([name,stage,status])=><div className="tracker-row" key={name}><strong>{name}</strong><span className="tracker-status">{status}</span><div className="tracker-bar" aria-label={`Stage ${stage+1} of 6`}>{["Concept","Requirements","Design","Prototype","Verification","Validation"].map((s,i)=><span key={s} className={i<=stage?"reached":""} title={s}/>)}</div></div>)}</div>
        <div className="safety-note"><span className="safety-icon">+</span><div><strong>Safety is an engineering requirement.</strong><p>AFYRA projects are at different stages of research and development. No product on this website is represented as clinically validated, approved for medical use or a substitute for professional healthcare.</p></div></div>
      </section>

      <section className="section knowledge" id="knowledge">
        <div className="section-kicker">05 — KNOWLEDGE & ENGINEERING RECORDS</div>
        <div className="section-heading"><div><h2>Engineering knowledge,<br/><em>made structured.</em></h2></div><p>A public index of reusable engineering record templates. These are outlines—not completed or approved records.</p></div>
        <label className="doc-filter">Filter records<select value={docFilter} onChange={e=>setDocFilter(e.target.value)}><option>All</option><option>Templates</option></select></label>
        <div className="docs-grid">{[["Project brief template","Problem, intended users, scope, constraints and next milestone."],["Requirements & acceptance criteria","Traceable requirements with measurable acceptance criteria."],["Risk register & hazard review","Hazards, causes, controls, residual risk and review status."],["Bench test plan & report","Setup, instruments, protocol, results, deviations and conclusions."],["Design review record","Decision log, alternatives, rationale, actions and sign-off."],["Prototype change record","Version, change rationale, impact assessment and verification."]].filter(()=>docFilter==="All"||docFilter==="Templates").map(([t,d],i)=><article className="doc-card" key={t}><span>DOC / {String(i+1).padStart(2,"0")} · TEMPLATE</span><h3>{t}</h3><p>{d}</p><small>Outline available · content not yet published</small></article>)}</div>
        <p className="docs-safety">Public documents will be reviewed before publication. Confidential design files, patient data, credentials and unpublished IP are not intended for this public hub.</p>
      </section>
      <section className="section journal" id="journal"><div className="section-kicker">06 — INNOVATION JOURNAL</div><div className="section-heading"><div><h2>Progress and lessons,<br/><em>recorded responsibly.</em></h2></div><p>Updates distinguish completed work from plans, research and unverified assumptions.</p></div><div className="journal-grid"><article><span>29 NOV 2026 · PLATFORM</span><h3>AFYRA web platform — initial deployment</h3><p>The public site and Python health endpoint are responding. Functional testing and security hardening remain outstanding. Deployment is not product validation.</p><small>Public progress note</small></article><article><span>ENGINEERING METHOD</span><h3>Stage-gate development</h3><p>Understand → Specify → Explore → Prototype → Verify → Validate. Stage advancement should be supported by reviewed evidence.</p><small>Method note</small></article></div></section>
      <section className="section contact" id="contact"><div className="contact-glow"/><div className="section-kicker">05 — COLLABORATE WITH US</div><div className="contact-content"><h2>Let's engineer what<br/><em>healthcare needs next.</em></h2><p>We welcome thoughtful conversations with researchers, engineers, clinicians, institutions and potential development partners.</p><a className="button button-light" href="https://github.com/demoivresphenomenal-pixel/afyra-biomedical-systems.-I" target="_blank" rel="noreferrer">View our development repository <span>↗</span></a><small>Official email and submission backend are not configured. This helper does not transmit or store your information.</small></div><form className="collab-form" onSubmit={e=>{e.preventDefault();const f=e.currentTarget;const data=["AFYRA collaboration inquiry","Name: "+f.elements.name.value.trim(),"Email: "+f.elements.email.value.trim(),"Interest: "+f.elements.interest.value,"",f.elements.message.value.trim()].join("\n");if(!navigator.clipboard?.writeText){f.querySelector(".form-feedback").textContent="Clipboard is not available in this browser. Nothing was sent or stored; copy the text manually.";return;}navigator.clipboard.writeText(data).then(()=>{f.querySelector(".form-feedback").textContent="Copied to clipboard. No message was sent or stored; paste into your email when official contact details are available."}).catch(()=>{f.querySelector(".form-feedback").textContent="Clipboard unavailable. Nothing was sent or stored; copy the text manually."});}}><p className="form-note">Local draft only — no submission backend, transmission or server-side storage.</p><label>Name<input name="name" required maxLength="80" autoComplete="name"/></label><label>Email<input name="email" type="email" required maxLength="254" autoComplete="email"/></label><label>Interest<select name="interest"><option>Research collaboration</option><option>Clinical / engineering advice</option><option>Institutional partnership</option><option>Funding / incubation</option><option>Technical contribution</option><option>Other</option></select></label><label>Message<textarea name="message" required maxLength="1200" rows="4" placeholder="Briefly describe your collaboration idea."/></label><button className="button button-primary" type="submit">Prepare inquiry <span>↗</span></button><p className="form-feedback" role="status"/></form><div className="contact-mark">AFYRA<span>BIOMEDICAL SYSTEMS</span></div></section>
    </main>
    <footer className="footer"><a className="footer-brand" href="#home">AFYRA<span>BIOMEDICAL SYSTEMS</span></a><p>Engineering Intelligence for Human Health.</p><span>© {new Date().getFullYear()} AFYRA Biomedical Systems · Development-stage initiative</span><span className="api-indicator" title="Backend health endpoint status">API: {apiStatus}</span></footer>
  <ProjectModal project={selectedProject} onClose={()=>setSelectedProject(null)}/></>;
}

function ProjectModal({project,onClose}) {
 if(!project)return null;return <div className="modal-backdrop" role="presentation" onClick={onClose}><section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="project-modal-title" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={onClose} aria-label="Close project brief">×</button><p className="section-kicker">PROJECT BRIEF · {project.id}</p><h2 id="project-modal-title">{project.name}</h2><p className="modal-subtitle">{project.subtitle}</p><div className="project-stage-mini"><span>Current maturity</span><strong>{project.status}</strong></div><div className="modal-detail-grid"><div><h3>Purpose</h3><p>{project.description}</p></div><div><h3>Current focus</h3><p>Status: {project.status}. Development notes and test evidence will be published after review.</p></div><div><h3>Next engineering step</h3><p>Define a documented, measurable next milestone with acceptance criteria and a risk review.</p></div><div><h3>Limitations</h3><p>Research and development only. No clinical performance or regulatory status is claimed.</p></div></div><p className="modal-disclaimer">This brief does not establish clinical performance, regulatory status or suitability for patient use.</p></section></div>;
}
export default App;