(() => {
  const $ = id => document.getElementById(id);
  // Keep both views mounted so filters and workflow progress survive a switch.
  function showAnalyst(active) {
    $("policy-tracker").hidden = active;
    $("policy-analyst").hidden = !active;
    $("show-tracker").setAttribute("aria-pressed", String(!active));
    $("show-analyst").setAttribute("aria-pressed", String(active));
    document.querySelector(".tracker-readout").hidden = active;
    $("analyst-demo").hidden = !active;
  }
  function switchView(active) {
    showAnalyst(active);
    const url = new URL(location.href);
    url.hash = active ? "analyst" : "";
    history.replaceState(null, "", url);
  }
  $("show-tracker").onclick = () => switchView(false);
  $("show-analyst").onclick = () => switchView(true);
  window.addEventListener("hashchange", () => showAnalyst(location.hash === "#analyst"));
  showAnalyst(location.hash === "#analyst");

  const reviewers = "Lotte de Vries (Procurement) and Bram Vermeer (Farm Operations)";
  const profile = {
    id: "farm",
    name: $("company-name").textContent,
    team: "Procurement and farm operations",
    legalName: "Lindenmere Growers B.V.",
    focus: "Grows ornamental plants in greenhouses for garden centers and wholesalers.",
    facts: [
      ["Country of incorporation", "Netherlands"],
      ["Countries of operation", "Netherlands and Belgium"],
      ["Annual revenue (2025)", "€18.5 million"],
      ["Employees", "120"],
      ["Greenhouse sites", "3 sites across 24 hectares"],
      ["Main crops", "Roses and chrysanthemums"]
    ],
    databases: [
      ["Inventory Management", "Tracks stock levels, storage locations and expiration dates across greenhouse sites."],
      ["Purchase Orders", "Lists items ordered, quantities, suppliers, approval status and expected delivery dates."],
      ["Supplier Directory", "Lists approved suppliers, their contact details and the products they supply."],
      ["Crop Management", "Tracks crop varieties, planting schedules and treatment histories by greenhouse."],
      ["Product Master", "Stores product codes, descriptions, active ingredients and approved uses."],
      ["Regulatory Compliance", "Tracks permits, regulatory requirements and compliance deadlines by country."],
      ["Employee Directory", "Lists employee roles, departments, contact details and approval responsibilities."]
    ],
    documents: [
      ["Company Overview", "Describes the business, its teams, greenhouse locations, products and customer markets."],
      ["Corporate Sustainability Strategy", "Sets priorities and targets for emissions, energy use, water conservation and waste reduction."],
      ["Regulatory Compliance Manual", "Identifies applicable regulations, who monitors changes and how each site reports compliance."],
      ["Procurement Policy", "Defines supplier requirements, spending limits and who can approve purchases or substitutions."],
      ["Agricultural Operations Manual", "Covers crop planning, irrigation, crop protection and daily greenhouse procedures."],
      ["Risk Management Framework", "Explains how teams assess likelihood and impact, assign responsibility and escalate risks."],
      ["Internal Communications Policy", "Specifies who receives updates, which channels to use and when management needs a briefing."]
    ],
    recommendation: [
      "Buprofezin appears on the label of an insecticide in your greenhouse inventory.",
      "The same product is on purchase order PO-184, awaiting approval for the next growing season. Approving the order now could leave you with stock you cannot use."
    ],
    impact: "The insecticide on order PO-184 is already in stock. Another shipment could leave the farm with unusable inventory and disposal costs.",
    action: "Hold PO-184. Count existing stock, check the national withdrawal notice for this product, and review authorized alternatives with the farm adviser before committing to another shipment.",
    subject: "Buprofezin: decisions for our next weekly meeting",
    task: "Review buprofezin stock and PO-184",
    agenda: "Compare stock on hand with the national withdrawal notice. Review supplier options and decide whether to cancel or replace PO-184."
  };
  const regulation = {
    title: "Implementing Regulation (EU) 2026/2517",
    url: "https://eur-lex.europa.eu/eli/reg_impl/2026/2517/oj/eng",
    adopted: "12 November 2026",
    published: "13 November 2026",
    effective: "3 December 2026",
    withdrawal: "3 June 2027",
    grace: "3 December 2027"
  };
  const framework = {
    title: "EU plant protection rules",
    url: "https://eur-lex.europa.eu/eli/reg/2009/1107/oj/eng",
    year: 2009,
    summary: "Article 46 allows national authorities to grant a grace period for existing stocks."
  };
  const restriction = {
    title: "Non-edible crop restriction",
    url: "https://eur-lex.europa.eu/eli/reg_impl/2017/360/oj/eng",
    year: 2017,
    summary: "The EU restricted possible authorizations for buprofezin to non-edible crops."
  };
  const assessment = {
    title: "EFSA risk assessment",
    url: "https://doi.org/10.2903/j.efsa.2025.9392",
    year: 2025,
    summary: "The European Food Safety Authority identified concerns about effects on the human thyroid."
  };
  const extension = {
    title: "Temporary approval extension",
    url: "https://eur-lex.europa.eu/eli/reg_impl/2026/2348/oj/eng",
    year: 2026,
    summary: "In October, the EU extended approval to 15 March 2027 while it considered renewal."
  };
  const historyDocs = [framework, restriction, assessment, extension];
  const draftSources = [regulation, framework, extension];
  const citation = (doc, label=doc.title) => `<a href="${doc.url}" target="_blank" rel="noopener">${label} ↗</a>`;
  const officialLink = `<div class="source">${citation(regulation,"Read the regulation on EUR-Lex")}</div>`;
  const draftLinks = `<div class="source"><h4>Supporting documents</h4>${draftSources.map(doc=>citation(doc)).join("")}</div>`;
  const sourceText = draftSources.map(doc=>`${doc.title}: ${doc.url}`).join("\n");
  const topic = "EU withdrawal of buprofezin";
  const withdrawal = `Member states must withdraw authorizations for products containing buprofezin by ${regulation.withdrawal}.`;
  const grace = `Any national grace period must end by ${regulation.grace}. It may be shorter or not granted at all.`;
  const change = `The EU did not renew approval of buprofezin. ${withdrawal} ${grace}`;
  const articles = [
    ["Non-renewal", "The EU did not renew approval of buprofezin as an active substance in plant protection products."],
    ["Approved substances list", "The regulation removes buprofezin from the EU list of approved active substances by deleting row 320 in Part A of the Annex to Regulation (EU) No 540/2011."],
    ["Product withdrawal", withdrawal],
    ["Grace periods", grace],
    ["Entry into force", `The regulation took effect on ${regulation.effective}, 20 days after publication in the Official Journal of the EU. It applies directly in all member states.`]
  ];
  const field = (heading, text, highlight=false) => `<div class="${highlight?'highlight':''}"><h4>${heading}</h4><p>${text}</p></div>`;
  const symbol = name => `<svg class="symbol" aria-hidden="true"><use href="#${name}"/></svg>`;
  const companySources = (icon,title,items) => `
    <details name="company-source">
      <summary>${symbol(icon)}${title}<span>${items.length}</span></summary>
      <dl tabindex="0" aria-label="${title}">${items.map(([name,description])=>`<dt>${name}</dt><dd>${description}</dd>`).join("")}</dl>
    </details>`;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  $("published-on").textContent = regulation.published;
  let state = "ready", tab = 0, selected = "tracker";

  const screeningResults=[
    [11,"policy updates detected"],
    [1,"relevant to the company's industry"]
  ];
  const inputs=[["law","Source",22],["archive","Memory",50],["company","Context",78]];
  const nodes = [
    ["tracker",11,21,"EU Climate Policy Tracker",`${screeningResults[0][0]} screened`,"globe"],
    ["feed",32,21,"Flagged for Review",`${screeningResults.at(-1)[0]} selected`,"doc"],
    ["agent",60,21,"AI Policy Analyst","Analysis & drafting","analysis"],
    ["output",89,21,"Generated Drafts","3 outputs","review"],
    ["law",34,70,"Official source","1 document","institution"],
    ["archive",60,70,"Policy archive",`${historyDocs.length} documents`,"database"],
    ["company",86,70,"Company profile","Context documents","office"]
  ];
  for(const [id,x,y,name,sub,icon] of nodes){
    const node=document.createElement("button");
    node.id=id;
    node.className="node";
    node.style.cssText=`--x:${x}%;--y:${y}%`;
    node.innerHTML=symbol(icon)+`<span class="caption">${name}<small>${sub}</small></span>`;
    if(id==="agent") for(const [, ,port] of inputs) node.insertAdjacentHTML("beforeend",`<span class="port" style="left:${port}%"></span>`);
    node.onclick=()=>inspect(id);
    $("board").append(node);
  }
  const mainEdges=[["tracker","feed"],["feed","agent"],["agent","output"]];
  function edge(id,d,main=false){
    return `<g id="edge-${id}"><path class="track ${main?'main':''}" d="${d}"/><path class="pulse" pathLength="100" d="${d}"/></g>`;
  }
  // Connect to the actual button edges, including when the browser resizes.
  function connect(){
    const box=$("board").getBoundingClientRect(), agent=$("agent").getBoundingClientRect();
    if (!box.width) return;
    $("board").querySelectorAll(".wire-label").forEach(el=>el.remove());
    const flow=mainEdges.map(([from,to])=>{
      const a=$(from).getBoundingClientRect(), b=$(to).getBoundingClientRect();
      const y=b.top+b.height/2-box.top;
      const d=`M${a.right-box.left} ${y} H${b.left-box.left-4}`;
      return edge(to==="output"?to:from,d,true);
    });
    const captionBottom=$("feed").querySelector(".caption").getBoundingClientRect().bottom-box.top;
    const sources=inputs.map(([id,label,port])=>{
      const target=$(id).getBoundingClientRect();
      const x=agent.left-box.left+agent.width*port/100, y=agent.bottom-box.top;
      const tx=target.left-box.left+target.width/2, ty=target.top-box.top;
      const center=(ty+y)/2;
      const mid=Math.max(center,captionBottom+18);
      // Keep the curve's midpoint under the label when the caption wraps.
      const bend=center+(mid-center)*4/3;
      $("board").insertAdjacentHTML("beforeend",`<span aria-hidden="true" class="wire-label" style="left:${(x+tx)/2}px;top:${mid}px">${label}</span>`);
      return edge(id,`M${tx} ${ty} C${tx} ${bend} ${x} ${bend} ${x} ${y}`);
    });
    $("links").innerHTML=flow.join("")+sources.join("");
    paint();
  }
  const steps=[
    ["tracker",`Screening ${screeningResults[0][0]} updates`],
    ["feed","Reviewing selected update"],
    ["law","Reading the regulation"],
    ["archive","Checking earlier sources"],
    ["agent","Summarizing changes"],
    ["company","Checking company records"],
    ["agent","Choosing next steps"],
    ["output","Preparing drafts"]
  ];
  let step=0;
  function paint(){
    const done=steps.slice(0,step).map(s=>s[0]);
    const active=state==="running"?steps[step][0]:null;
    for(const [id] of nodes){
      $(id).classList.toggle("done",done.includes(id));
      $(id).classList.toggle("active",id===active);
      $(id).setAttribute("aria-pressed",id===selected);
      const edge=$("edge-"+id);
      if(!edge) continue;
      edge.firstElementChild.classList.toggle("lit",done.includes(id)||id===active);
      const pulse=edge.lastElementChild;
      pulse.style.display=active===id&&!reduced.matches?"":"none";
    }
    $("progress").innerHTML=steps.map((_,i)=>`<i class="${i<step?'lit':''}"></i>`).join("");
  }
  function show(kind,title,meta,body){
    document.querySelector(".inspector").scrollTop=0;
    $("policy-alert").hidden=selected!=="feed";
    $("kind").hidden=!kind;
    $("kind").textContent=kind;
    $("title").textContent=title;
    $("meta").hidden=!meta;
    $("meta").textContent=meta;
    $("body").innerHTML=body;
    const results=state==="done"&&selected==="output";
    $("tabs").hidden=$("export").hidden=!results;
    paint();
  }
  function inspect(id){
    selected=id;
    const p=profile;
    const list=`<div class="ready-list">${[["doc","One-page policy brief"],["mail","Internal email draft"],["cal","Calendar reminder"]].map(([s,name])=>`<span class="row">${symbol(s)}${name}</span>`).join("")}</div>`;
    switch(id){
      case "tracker":
        show("Daily monitoring · Simulation","EU Climate Policy Tracker","",
          `<p>In this demo, the farm screens EU policy updates against the active ingredients in its inventory and pending orders.</p>`+
          `<div><h4>Screening results</h4><ol class="screening-results">${screeningResults.map(([count,label],i)=>
            `<li style="--share:${100*count/screeningResults[0][0]}%;--delay:${i*.25}s"><strong>${count}</strong> ${label}</li>`
          ).join("")}</ol></div>`+
          `<div class="source"><button type="button" id="open-tracker">Open Policy Tracker</button></div>`);
        $("open-tracker").onclick = () => {
          switchView(false);
          $("show-tracker").focus();
        };
        break;
      case "feed":
        show("",topic,`Effective ${regulation.effective}`,
          `<p>The EU decided not to renew approval of buprofezin, an active ingredient in insecticides. ${withdrawal}</p>`+
          field("Industry Impact","A range of agricultural businesses, from plant nurseries to flower farms, use buprofezin to control pests on non-edible crops.",true));
        break;
      case "law":
        show("Official source",regulation.title,"",
          `<dl class="law-facts">
            <dt>Jurisdiction</dt><dd>European Union</dd>
            <dt>Issuing authority</dt><dd>European Commission</dd>
          </dl>
          <div class="key-dates">
            <h4 class="row">${symbol("cal")}Key dates</h4>
            <dl>
              <div><dt>Adopted</dt><dd>${regulation.adopted}</dd></div>
              <div><dt>Published</dt><dd>${regulation.published}</dd></div>
              <div><dt>In force</dt><dd>${regulation.effective}</dd></div>
              <div class="deadline"><dt>Withdrawal deadline</dt><dd>${regulation.withdrawal}</dd></div>
              <div class="deadline"><dt>Grace period limit</dt><dd>${regulation.grace}</dd></div>
            </dl>
          </div>
          <div class="law-articles">${articles.map(([title,summary],i)=>
            `<details><summary>Article ${i+1} · ${title}</summary><p>${summary}</p></details>`
          ).join("")}</div>`+officialLink);
        break;
      case "archive":
        show("Policy archive","Buprofezin approval history","2009–2026 · In chronological order",
          historyDocs.map(doc=>`<div class="archive-item">${citation(doc,`${doc.year} · ${doc.title}`)}<p>${doc.summary}</p></div>`).join(""));
        break;
      case "company":
        show("Company profile · Fictional",p.legalName,p.name,
          `<p>${p.focus}</p>
          <div class="company-records">
            <dl class="company-facts">${p.facts.map(([label,value])=>
              `<div><dt>${label}</dt><dd>${value}</dd></div>`
            ).join("")}</dl>
            <div class="company-sources">
              ${companySources("database","Linked databases",p.databases)}
              ${companySources("doc","Context documents",p.documents)}
            </div>
          </div>`);
        break;
      case "agent":
        show("AI analyst · Simulation","Regulatory Impact Assessment",p.legalName,
          `<div class="exposure"><h4>Identified Exposure</h4>${p.recommendation.map(text=>`<p>${text}</p>`).join("")}</div>`+
          `<div class="highlight assessment-actions">
            ${field("Recommended Action",p.action)}
            ${field(`Decision Needed By ${reviewLabel}`,"At the internal review, decide whether to cancel PO-184 or switch to an authorized alternative.")}
          </div>`);
        break;
      case "output":
        if(state==="done") drafts();
        else show("Review queue","Three drafts for review",p.team,list+`<p>Run the workflow to preview and download the drafts. You decide what to share.</p>`);
    }
  }
  const reviewDate = new Date();
  reviewDate.setDate(reviewDate.getDate()+7);
  const reviewLabel=reviewDate.toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"});
  function emailBody(){
    return [
      "Hi Lotte and Bram,",
      "A new EU regulation phases out buprofezin, an active ingredient in an insecticide we use in our greenhouses. Can we review it at our next weekly meeting?",
      "We have two decisions on the agenda:",
      "Procurement: Should we cancel PO-184 or change the order to an authorized alternative?",
      "Farm Operations: How much of our existing stock can we use before the local deadlines, and how should we dispose of the rest?",
      "Lotte, could you confirm the supplier’s cancellation terms and get prices for authorized alternatives? Bram, could you bring an updated inventory count for each greenhouse?",
      "In the meantime, please keep PO-184 on hold.",
      `The short policy brief “${topic}” explains what’s changing and how it affects our greenhouses.`,
      "Thanks for your help."
    ];
  }
  function email(){
    return `To: ${reviewers}\nSubject: ${profile.subject}\n\n${emailBody().join("\n\n")}\n\nSources:\n${sourceText}`;
  }
  function drafts(){
    const p=profile;
    [...$("tabs").children].forEach((button,i)=>button.setAttribute("aria-pressed",tab===i));
    if(tab===0){
      show("Ready for review",topic,`In force since ${regulation.effective}`,
        field("What changed",change)+field("Business impact",p.impact)+field("Suggested Actions",p.action,true)+draftLinks);
    }else if(tab===1){
      show("Suggested Internal Email",p.subject,`To: ${reviewers} · Unsent`,
        emailBody().map(text=>`<p>${text}</p>`).join("")+draftLinks);
    }else{
      show("Suggested reminder",p.task,reviewLabel,
        field("Reviewers",reviewers)+field("Review agenda",p.agenda,true)+field("Timing","An internal check-in one week from today, not a regulatory deadline.")+draftLinks);
    }
    $("export").innerHTML=symbol("down")+["Download PDF","Download email draft (.txt)","Download reminder (.ics)"][tab];
  }
  [...$("tabs").children].forEach((button,i)=>button.onclick=()=>{tab=i;drafts()});
  $("run").onclick=async()=>{
    state="running";
    $("run").disabled=true;
    $("run").lastElementChild.textContent="Running…";
    for(step=0;step<steps.length;step++){
      const [id,label]=steps[step];
      $("status").textContent=label;
      inspect(id);
      const duration=id==="tracker"?2400:680;
      await new Promise(resolve=>setTimeout(resolve,reduced.matches?100:duration));
    }
    state="done";
    tab=0;
    $("status").textContent="3 drafts ready for review";
    $("run").lastElementChild.textContent="Run again";
    $("run").disabled=false;
    inspect("output");
  };
  inspect("tracker");
  new ResizeObserver(connect).observe($("board"));

  // All three actions create local files. Nothing is sent to another service.
  function calendarFile() {
    const {task, agenda} = profile;
    const day = [
      reviewDate.getFullYear(),
      String(reviewDate.getMonth()+1).padStart(2,"0"),
      String(reviewDate.getDate()).padStart(2,"0")
    ].join("");
    const stamp = new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d+Z/,"Z");
    const escape = text => text.replace(/([\\,;])/g,"\\$1").replace(/\n/g,"\\n");
    return [
      "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Policy intelligence//Demo//EN",
      "BEGIN:VEVENT",`UID:2026-2517-${profile.id}-${day}@policy-demo.invalid`,
      `DTSTAMP:${stamp}`,`DTSTART;VALUE=DATE:${day}`,`SUMMARY:${escape(task)}`,
      `DESCRIPTION:${escape(`Reviewers: ${reviewers}\n${agenda}\nSuggested internal review, not a legal deadline.\n\nSources:\n${sourceText}`)}`,
      `URL:${regulation.url}`,"STATUS:TENTATIVE","TRANSP:TRANSPARENT",
      "END:VEVENT","END:VCALENDAR",""
    ].map(line=>line.replace(/(.{72})(?=.)/g,"$1\r\n ")).join("\r\n");
  }

  // Single-page PDF using built-in Helvetica and the prepared ASCII copy.
  function briefFile() {
    const p = profile;
    const ink = "0.047 0.149 0.216", teal = "0 0.447 0.424";
    const commands = [`${ink} rg 0 764 595 78 re f`,`${teal} rg 0 760 595 4 re f`];
    const pdfString = str => str.replace(/[^\x20-\x7e]/g," ").replace(/([\\()])/g,"\\$1");
    function text(str,y,size,bold=false,color=ink) {
      const content = pdfString(str);
      commands.push(`BT ${color} rg /${bold?"B":"R"} ${size} Tf 48 ${y} Td (${content}) Tj ET`);
    }
    text("AI POLICY ANALYST    /    DRAFT FOR REVIEW",798,11,true,"0.514 0.902 0.835");
    text(topic,728,29,true);
    text(`${p.name}    /    In force since ${regulation.effective}`,698,13);
    let y = 639;
    for (const [label,body] of [
      ["What changed",change],["Business impact",p.impact],
      [`Suggested Actions: ${p.team}`,p.action],
      ["Follow-up",`Suggested internal review: ${reviewLabel}. This is not a regulatory deadline.`]
    ]) {
      text(label,y,15,true,teal);
      y -= 24;
      let line = "";
      for(const word of body.split(" ")) {
        if(line.length+word.length>68) {
          text(line,y,12);
          y -= 17;
          line = "";
        }
        line += (line?" ":"")+word;
      }
      text(line,y,12);
      y -= 40;
    }
    text("SOURCES",165,10,true,teal);
    const annotations = draftSources.map((doc,i)=>{
      const baseline = 145 - i*27;
      text(doc.title,baseline,10,true);
      text(doc.url,baseline-11,9,false,teal);
      return `<< /Type /Annot /Subtype /Link /Rect [48 ${baseline-14} 410 ${baseline+9}] /Border [0 0 0] /A << /S /URI /URI (${pdfString(doc.url)}) >> >>`;
    });
    text("Illustrative analysis. Check the current official text before acting.",46,10);
    const stream = commands.join("\n")+"\n";
    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /R 4 0 R /B 5 0 R >> >> /Contents 6 0 R /Annots [${annotations.map((_,i)=>`${7+i} 0 R`).join(" ")}] >>`,
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
      `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
      ...annotations
    ];
    let pdf = "%PDF-1.4\n";
    const offsets = ["0000000000 65535 f "];
    objects.forEach((object,i)=>{
      offsets.push(`${String(pdf.length).padStart(10,"0")} 00000 n `);
      pdf += `${i+1} 0 obj\n${object}\nendobj\n`;
    });
    return pdf+`xref\n0 ${offsets.length}\n${offsets.join("\n")}\ntrailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`;
  }

  $("export").onclick=()=>{
    const [build,type,name]=[
      [briefFile,"application/pdf","brief.pdf"],
      [email,"text/plain;charset=utf-8","email.txt"],
      [calendarFile,"text/calendar;charset=utf-8","review.ics"]
    ][tab];
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([build()],{type}));
    link.download=`buprofezin-${profile.id}-${name}`;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
})();
