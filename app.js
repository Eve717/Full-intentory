const scene = document.querySelector("#scene");
const panelMode = document.querySelector("#panelMode");
const panelContent = document.querySelector("#panelContent");
const log = document.querySelector("#log");
const resetBtn = document.querySelector("#resetBtn");
const demoBtn = document.querySelector("#demoBtn");
const interfacePanel = document.querySelector(".interface-panel");
const tuneBtn = document.querySelector("#tuneBtn");
const closeTuneBtn = document.querySelector("#closeTuneBtn");
const tunePanel = document.querySelector("#tunePanel");
const fontSelect = document.querySelector("#fontSelect");
const boardCards = document.querySelectorAll(".board-card");
const evidenceOverlay = document.querySelector("#evidenceOverlay");
const evidenceTitle = document.querySelector("#evidenceTitle");
const evidenceStatus = document.querySelector("#evidenceStatus");
const evidenceKicker = document.querySelector("#evidenceKicker");
const evidenceClose = document.querySelector("#evidenceClose");
const evidenceStart = document.querySelector("#evidenceStart");
const evidenceTestimony = document.querySelector("#evidenceTestimony");
const evidenceWitnessImage = document.querySelector("#evidenceWitnessImage");
const evidenceWitnessCode = document.querySelector("#evidenceWitnessCode");
const evidenceWitnessRole = document.querySelector("#evidenceWitnessRole");
const evidenceWitnessLine = document.querySelector("#evidenceWitnessLine");
const testimonyQuestionForm = document.querySelector("#testimonyQuestionForm");
const testimonyQuestion = document.querySelector("#testimonyQuestion");
const caseCursor = document.createElement("div");
let logTimer = null;
let demoTimer = null;
let currentPanel = "covered";
let currentEvidence = null;
let evidenceReturnTarget = null;
let evidenceTimer = null;
let evidenceRevealTimer = null;
let evidenceHasPlayed = false;
let evidenceDialogueIndex = 0;
let activeFolderSection = "cover";
const roomProgress = {};
const roomViews = { materialRoom: "front", digitalRoom: "front", relationalRoom: "front" };
const viewedEvidence = new Set();
const requiredEvidence = ["material", "digital", "relational"];
const panelScreens = new Set([
  "inspect",
  "assets",
  "files",
  "caseFolder",
  "anomaly",
  "materialRoom",
  "digitalRoom",
  "relationalRoom",
  "material",
  "digital",
  "relational",
  "closed",
]);

let audioContext = null;
let lastClickSoundAt = 0;

caseCursor.className = "case-cursor";
caseCursor.setAttribute("aria-hidden", "true");
document.body.append(caseCursor);

function ensureAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!audioContext) {
    audioContext = new AudioCtx();
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }

  return audioContext;
}

function playClickSound() {
  const now = performance.now();
  if (now - lastClickSoundAt < 45) return;
  lastClickSoundAt = now;

  const context = ensureAudioContext();
  if (!context) return;

  const start = context.currentTime;
  const master = context.createGain();
  const click = context.createOscillator();
  const tick = context.createOscillator();
  const filter = context.createBiquadFilter();

  master.gain.setValueAtTime(0.0001, start);
  master.gain.exponentialRampToValueAtTime(0.16, start + 0.006);
  master.gain.exponentialRampToValueAtTime(0.0001, start + 0.075);

  click.type = "square";
  click.frequency.setValueAtTime(132, start);
  click.frequency.exponentialRampToValueAtTime(74, start + 0.05);

  tick.type = "triangle";
  tick.frequency.setValueAtTime(950, start);
  tick.frequency.exponentialRampToValueAtTime(520, start + 0.035);

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1800, start);
  filter.Q.setValueAtTime(0.7, start);

  click.connect(filter);
  tick.connect(filter);
  filter.connect(master);
  master.connect(context.destination);

  click.start(start);
  tick.start(start);
  click.stop(start + 0.08);
  tick.stop(start + 0.045);
}

function playPickupSound() {
  const now = performance.now();
  if (now - lastClickSoundAt < 45) return;
  lastClickSoundAt = now;

  const context = ensureAudioContext();
  if (!context) return;

  const start = context.currentTime;
  const duration = 0.16;
  const sampleRate = context.sampleRate;
  const buffer = context.createBuffer(1, sampleRate * duration, sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < data.length; i += 1) {
    const t = i / sampleRate;
    const envelope = Math.exp(-t * 18);
    const scratch = (Math.random() * 2 - 1) * envelope;
    const softTap = Math.sin(2 * Math.PI * 140 * t) * Math.exp(-t * 30);
    data[i] = scratch * 0.34 + softTap * 0.18;
  }

  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();

  filter.type = "bandpass";
  filter.frequency.setValueAtTime(850, start);
  filter.frequency.exponentialRampToValueAtTime(360, start + duration);
  filter.Q.setValueAtTime(0.65, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.12, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  source.buffer = buffer;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  source.start(start);
  source.stop(start + duration);
}

const evidenceLabels = {
  material: {
    kicker: "EVIDENCE FOOTAGE 01",
    title: "Organic assets",
    status: "LOADING BODY TRANSFER RECORD...",
  },
  digital: {
    kicker: "EVIDENCE FOOTAGE 02",
    title: "Digital estate",
    status: "LOADING ACCOUNT ARCHIVE...",
  },
  relational: {
    kicker: "EVIDENCE FOOTAGE 03",
    title: "Relational exception",
    status: "LOADING MEMORY FRAGMENT...",
  },
};

const roomData = {
  materialRoom: {
    className: "room-scene-organic",
    mode: "ORGANIC ROOM",
    log: "Organic processing room opened. Locate procedural evidence before playback.",
    kicker: "Room 01 / Organic assets",
    title: "Organic Processing Room",
    text: "A body enters the settlement system as usable material.",
    summary: "The body is no longer introduced as a person. It is received, checked, labelled, and made available to the record.",
    mission: "Locate material proof. Register at least three objects to unlock the evidence footage.",
    primary: "organic-room-front.webp",
    evidence: "material",
    ready: "ORGANIC RECORD READY",
    witness: {
      role: "Medical Officer",
      code: "BPAS ORGANIC INTAKE",
      line: "We do not handle a person here. We handle what remains transferable.",
      image: "testimony-medical-officer.webp",
      intro: "I am the Medical Officer. I record the point where the body stops being addressed as a person and begins moving as material.",
      dialogue: [
        "The body entered as a person. The paperwork did not.",
        "Every label made the transfer easier, and the subject harder to see.",
        "By the end, there was no mystery in the room. Only inventory.",
      ],
      replies: {
        here: "This room converts the body into processable material. The evidence is not about disappearance; it is about administrative visibility.",
        body: "The body was not hidden. It was made too visible: jar, tag, table, form, cabinet, stamp. Each object made it easier to process and harder to mourn.",
        身体: "The body was not hidden. It was made too visible: jar, tag, table, form, cabinet, stamp. Each object made it easier to process and harder to mourn.",
        organ: "The organ is separated from biography. Once assigned, it becomes useful material before it remains someone.",
        tissue: "Tissue enters the record through preservation, labelling, and approval. The procedure does not ask what the tissue meant to anyone.",
        jar: "The jar preserves material and removes context. It keeps the body visible while making the person absent.",
        tag: "The tag lets a sample travel without the person attached. Identity becomes a handle for movement.",
        table: "The receiving table is the first surface of conversion. A subject arrives there and leaves as an item in sequence.",
        form: "The form turns ambiguity into routing. Once written, the body can move through the institution without speaking.",
        stamp: "The stamp is permission disguised as closure. It decides what may circulate and what becomes residue.",
        cabinet: "The cabinet arranges remains into proof. Its order is calm, but the calm is administrative.",
        transfer: "Transfer begins when the table receives the body and the form names what can move. After that, the person becomes routing information.",
        转移: "Transfer begins when the table receives the body and the form names what can move. After that, the person becomes routing information.",
        person: "Personhood is not rejected directly. It is simply not required for the procedure to continue.",
        death: "Death is treated as a change of category: from subject to asset, from story to record.",
        proof: "Proof here means the material can be handled, labelled, and defended inside the system.",
      },
    },
    clues: [
      { id: "jar", label: "Specimen jar", note: "Body received.", story: "The jar turns tissue into evidence. The object is preserved before it is understood.", log: "Specimen jar logged. Organic material is now readable as evidence.", view: "left", image: "clue-organic-jar.webp" },
      { id: "tray", label: "Specimen tags", note: "Identity tied to material.", story: "The tag lets the sample travel without the person attached to it.", log: "Specimen tags attached. Identity has been reduced to a transferable label.", view: "left", image: "clue-organic-tags.webp" },
      { id: "table", label: "Receiving table", note: "Body placed into intake.", story: "This is the first surface of transfer. The body arrives as a subject and leaves as inventory.", log: "Receiving table confirmed. The body enters the intake sequence.", view: "front", image: "clue-organic-table.webp" },
      { id: "form", label: "Transfer form", note: "Organs assigned.", story: "The form makes the body legible. Once written, the asset can move without its person.", log: "Transfer form completed. Personhood is removed from material routing.", view: "front", image: "clue-organic-form.webp" },
      { id: "cabinet", label: "Preserved archive", note: "Viability recorded.", story: "The specimens are held upright like proof. They remain visible, but the life attached to them is missing.", log: "Preserved archive indexed. Visible remains are filed as usable proof.", view: "right", image: "clue-organic-archive-jars.webp" },
      { id: "stamp", label: "Approval stamp", note: "Only usable tissue enters the record.", story: "The stamp decides what can circulate. What cannot be used becomes residue.", log: "Approval stamp registered. Usable tissue enters circulation.", view: "right", image: "clue-organic-stamp.webp" },
    ],
  },
  digitalRoom: {
    className: "room-scene-digital",
    mode: "DIGITAL ROOM",
    log: "Digital recovery room opened. Locate account traces before playback.",
    kicker: "Room 02 / Digital estate",
    title: "Digital Recovery Room",
    text: "A life is compressed into accounts, archives, and residual traces.",
    summary: "Accounts, drives, passwords, and printouts are gathered into a transferable index. The system keeps access, not presence.",
    mission: "Recover access points. Register at least three traces before the archive can be played.",
    primary: "digital-room-front.webp",
    evidence: "digital",
    ready: "DIGITAL INDEX READY",
    witness: {
      role: "BPAS Records Supervisor",
      code: "DIGITAL ESTATE REVIEW",
      line: "Access is not the same as ownership. But the system only asks whether access exists.",
      image: "testimony-bpas-supervisor.webp",
      intro: "I am the BPAS Records Supervisor. I decide when accounts, drives, and access traces are stable enough to enter the archive.",
      dialogue: [
        "A password opens a room. It does not explain who has the right to enter.",
        "The archive accepted fragments, duplicates, and corrupted remains equally.",
        "The system found proof of access. It did not find proof of belonging.",
      ],
      replies: {
        here: "This room converts a life into access events, backup traces, and recoverable files. It can open the archive without knowing who should hold it.",
        access: "Access proves entry, not inheritance. The sealed file, terminal, drive, server, and disks all answer how to open the estate, not who should receive it.",
        权限: "Access proves entry, not inheritance. The sealed file, terminal, drive, server, and disks all answer how to open the estate, not who should receive it.",
        password: "A password is a ritual key. It opens the archive, but it cannot certify care, consent, or belonging.",
        file: "The sealed access file makes entry official. It does not make entry intimate or rightful.",
        terminal: "The terminal turns identity into a login event. If the screen accepts you, the system calls that proof.",
        printout: "The printout gives unstable data a paper body. Once printed, uncertainty begins to look official.",
        server: "The server keeps the estate awake after the person is gone. Its lights become a mechanical form of afterlife.",
        disk: "The recovered disks keep leftovers: useful, damaged, duplicated, and oddly personal.",
        archive: "The archive does not remember like a person. It stores fragments in a way that can be searched and transferred.",
        data: "Data survives as copies, backups, printouts, and damage. The archive keeps what can be indexed, even when meaning is missing.",
        数据: "Data survives as copies, backups, printouts, and damage. The archive keeps what can be indexed, even when meaning is missing.",
        owner: "Ownership is treated as a field to complete. Belonging is treated as noise.",
        account: "Accounts make a life look recoverable. But an account is only a doorway, not the room itself.",
        memory: "Digital memory is portable because it has already been reduced. What remains may be accurate and still incomplete.",
      },
    },
    clues: [
      { id: "password", label: "Sealed access file", note: "Access is not ownership.", story: "The file opens a record, but it does not explain who should receive it.", log: "Access file opened. The system has proof of entry, but not proof of belonging.", view: "left", image: "clue-digital-access-keys.webp" },
      { id: "drive", label: "Archive drive", note: "Data compressed.", story: "The drive stores a life as backup material. Compression makes memory portable and smaller.", log: "Archive drive mounted. Memory has been compressed into storage.", view: "left", image: "clue-digital-archive-drive.webp" },
      { id: "terminal", label: "CRT terminal", note: "Accounts found.", story: "The screen is blank until the system asks for proof. Identity becomes a login event.", log: "CRT terminal awakened. Identity appears as a login event.", view: "front", image: "clue-digital-crt-terminal.webp" },
      { id: "printout", label: "Transfer packet", note: "Records prepared for transfer.", story: "The printer turns unstable data into paper authority. What prints appears settled.", log: "Transfer packet printed. Unstable data has become paper authority.", view: "front", image: "clue-digital-printout-packet.webp" },
      { id: "server", label: "Server rack", note: "Archive state compressed.", story: "The server keeps the estate awake after the person is gone. Small lights replace breath.", log: "Server rack active. The estate continues after the person is gone.", view: "right", image: "clue-digital-server-rack.webp" },
      { id: "disk", label: "Recovered disks", note: "Residual data retained.", story: "The disks contain leftovers: useful, damaged, duplicated, and still strangely intimate.", log: "Recovered disks retained. Damaged leftovers remain strangely intimate.", view: "right", image: "clue-digital-disks.webp" },
    ],
  },
  relationalRoom: {
    className: "room-scene-relational",
    mode: "RELATIONAL ROOM",
    log: "Relational review room opened. Locate witness traces before playback.",
    kicker: "Room 03 / Relational estate",
    title: "Relational Review Room",
    text: "The system can count contact. It cannot inherit attachment.",
    summary: "The final room records contact, testimony, and frequency. It finds the relationship but cannot transfer it.",
    mission: "Review relational evidence. The archive may complete, but the asset may not resolve.",
    primary: "relational-room-front.webp",
    evidence: "relational",
    ready: "EXCEPTION READY",
    witness: {
      role: "Family Witness",
      code: "RELATIONAL REVIEW",
      line: "They asked me what I inherited. I did not know how to answer.",
      image: "testimony-family-witness.webp",
      intro: "I am the Family Witness. I can speak about the bond, but I cannot make it fit the inheritance form.",
      dialogue: [
        "They asked for relation, frequency, dependency, proof.",
        "I could describe the bond, but the form had nowhere to keep it.",
        "Asset 023 was not missing. It was impossible to transfer.",
      ],
      replies: {
        here: "This room gathers testimony, photographs, and refusal. It proves relation, then shows why relation cannot be transferred.",
        relation: "The photograph, microphone, witness tape, and rejected form all prove relation differently. None of them can move the attachment itself.",
        关系: "The photograph, microphone, witness tape, and rejected form all prove relation differently. None of them can move the attachment itself.",
        photo: "The photograph proves relation visually, but the system cannot measure what the image holds.",
        microphone: "The microphone turns grief into recordable sound. It preserves the statement, not the attachment.",
        witness: "The witness can describe the bond, but description is not transfer. The system keeps testimony as a substitute.",
        tape: "The tape repeats the voice, but repetition is not presence.",
        form: "The rejected form is where the archive admits its own limit. Some things cannot become a transferable field.",
        rejected: "Rejected does not mean unimportant. Here it means the evidence matters too much to fit the inventory.",
        inherit: "Inheritance can take objects, files, and rights. It cannot take the exact shape of being loved by someone.",
        继承: "Inheritance can take objects, files, and rights. It cannot take the exact shape of being loved by someone.",
        asset: "Asset 023 fails because the system tries to file a relation as property. The refusal is the evidence.",
        grief: "Grief is legible only as testimony, frequency, or dependency. The feeling itself remains outside the form.",
        love: "Love can leave traces, but it cannot be settled like property.",
      },
    },
    clues: [
      { id: "photo", label: "Family photograph", note: "Relation visible.", story: "The photograph proves closeness visually, but the record cannot measure what the image holds.", log: "Family photograph scanned. Closeness detected, measurement unavailable.", view: "left", image: "relational-assets-photo.webp" },
      { id: "contact", label: "Interview microphone", note: "Contact is spoken into record.", story: "The microphone captures a voice as evidence. It keeps the statement, not the attachment.", log: "Interview microphone logged. Voice is preserved; attachment is not.", view: "right", image: "clue-relational-microphone.webp" },
      { id: "witness", label: "Witness tape", note: "Meaning spoken into record.", story: "The witness can describe the bond. The system can only keep the recording.", log: "Witness tape archived. Testimony exists, but meaning does not transfer.", view: "left", image: "clue-relational-witness-tape.webp" },
      { id: "rejected", label: "Rejected form", note: "Asset 023 cannot be inherited.", story: "The exception is the point where the inventory admits its limit.", log: "Rejected form returned. Asset 023 cannot be inherited.", view: "front", image: "clue-relational-rejected-form.webp" },
    ],
  },
};

function roomTemplate(key) {
  const room = roomData[key];
  const clues = room.clues
    .map(
      (clue) => `
        <button
          class="room-object room-object-${clue.id}"
          data-room="${key}"
          data-room-clue="${clue.id}"
          data-room-view-target="${clue.view || "front"}"
          data-note="${clue.note}"
          type="button"
        >
          <span>${clue.label}</span>
        </button>
      `,
    )
    .join("");

  const primaryImage = room.primary
    ? `style="--room-primary-image: url('./assets/${room.primary}')"`
    : "";

  return `
    <section class="room-scene ${room.className}" data-room-scene="${key}" data-room-stage="card">
      <article class="room-case-card" ${primaryImage}>
        <div class="room-case-copy">
          <p>${room.kicker}</p>
          <h2>${room.title}</h2>
          <span>${room.text}</span>
          <strong>${room.summary}</strong>
        </div>
        <button class="room-case-preview" data-room="${key}" data-room-enter type="button">
          <span>Enter map</span>
        </button>
      </article>
      <div class="room-map-layer">
        <div class="room-map-status">
          <span>${room.kicker}</span>
          <strong data-room-counter>CLUES 0/${room.clues.length}</strong>
        </div>
        <button class="room-map-back" data-action="reveal" type="button">&lt; BACK</button>
        ${
          key === "materialRoom" || key === "digitalRoom" || key === "relationalRoom"
            ? `
              <div class="room-nav" aria-label="Room view controls">
                <button data-room="${key}" data-room-turn="left" type="button" aria-label="Turn left">‹</button>
                <span data-room-view-label>FRONT VIEW</span>
                <button data-room="${key}" data-room-turn="right" type="button" aria-label="Turn right">›</button>
              </div>
            `
            : ""
        }
        <div class="room-objects">${clues}</div>
        <button class="room-play" data-room="${key}" data-room-play="${room.evidence}" type="button">
          Evidence locked
        </button>
      </div>
      <article class="clue-book" data-clue-book aria-hidden="true">
        <button class="clue-book-close" data-clue-close type="button">BACK TO SCENE &gt;</button>
        <div class="clue-visual" data-clue-visual></div>
        <div class="testimony-visual" data-testimony-visual aria-hidden="true"></div>
        <div class="clue-copy">
          <p data-clue-kicker>Recorded object</p>
          <h3 data-clue-title></h3>
          <span data-clue-note></span>
          <strong data-clue-story></strong>
        </div>
        <div class="testimony-copy" data-testimony-copy aria-hidden="true">
          <p data-testimony-code></p>
          <h3 data-testimony-role></h3>
          <strong data-testimony-line></strong>
        </div>
      </article>
    </section>
  `;
}

const content = {
  covered: {
    mode: "MAIN MENU",
    log: "Protocol waiting. Candelabra field visible on desk.",
    html: `
      <h1>Full Inventory</h1>
      <p>A desk recording is ready. Flame, files, and archived estate material have been detected.</p>
      <div class="card">
        <div class="asset-row"><span>Recording status</span><strong>Idle</strong></div>
        <div class="asset-row"><span>Case reference</span><strong>04417</strong></div>
        <div class="asset-row"><span>Recommended action</span><strong>New recording</strong></div>
      </div>
      <p>Select <span class="warning">NEW RECORDING</span> to begin inspection.</p>
    `,
  },
  reveal: {
    mode: "RECORDING ACTIVE",
    log: "Recording started. Flame, desk evidence, and case file detected.",
    html: `
      <h1>Full Inventory</h1>
      <p>The office desk presents as a settlement surface: flame, paper, archive, and administrative judgement gathered into one frame.</p>
      <div class="card">
        <div class="asset-row"><span>Candle flame</span><strong>Active</strong></div>
        <div class="asset-row"><span>Desk evidence</span><strong>Visible</strong></div>
        <div class="asset-row"><span>Case file</span><strong>Detected</strong></div>
      </div>
    `,
  },
  inspect: {
    mode: "OBJECT INSPECTION",
    log: "Candelabra registered as BPAS settlement apparatus.",
    html: `
      <h2>Candelabra Apparatus</h2>
      <p>The three-arm structure functions as a ceremonial balance. Its purpose is not measurement accuracy, but the appearance of administrative judgement.</p>
      <div class="card">
        <div class="asset-row"><span>Material</span><strong>Black metal</strong></div>
        <div class="asset-row"><span>Function</span><strong>Suspension frame</strong></div>
        <div class="asset-row"><span>Mechanism</span><strong>Paused / manual</strong></div>
      </div>
      <p class="warning">The system does not require the object to move in order to process it.</p>
    `,
  },
  assets: {
    mode: "ASSET TAGS",
    log: "Material and relational tags opened.",
    html: `
      <h2>Suspended Assets</h2>
      <div class="card">
        <div class="asset-row"><span>ASSET 001</span><strong>Lung tissue</strong></div>
        <div class="asset-row"><span>ASSET 003</span><strong>Cardiac tissue</strong></div>
        <div class="asset-row"><span>ASSET 023</span><strong class="warning">Relational exception</strong></div>
      </div>
      <p>Each asset has been assigned a readable label. The label stabilises the object as inventory.</p>
    `,
  },
  files: {
    mode: "CASE FILE",
    log: "Case file index retrieved. Printed documents pending placement.",
    html: `
      <h2>Case File</h2>
      <div class="card">
        <div class="asset-row"><span>Cover sheet</span><strong>Prepared</strong></div>
        <div class="asset-row"><span>Organ assessment</span><strong>Prepared</strong></div>
        <div class="asset-row"><span>Digital estate notice</span><strong>Prepared</strong></div>
        <div class="asset-row"><span>Relational review</span><strong class="warning">Flagged</strong></div>
      </div>
      <p>Open the relational section to process the unresolved asset.</p>
    `,
  },
  caseFolder: {
    mode: "CASE FOLDER",
    log: "Case folder opened. Select a tab, then load the matching record.",
    html: `
      <section class="case-folder-screen" aria-label="Interactive case folder">
        <button class="folder-hot folder-hot-cover active" data-folder="cover" type="button" aria-label="Cover tab"></button>
        <button class="folder-hot folder-hot-organic" data-folder="organic" type="button" aria-label="Organic tab"></button>
        <button class="folder-hot folder-hot-digital" data-folder="digital" type="button" aria-label="Digital tab"></button>
        <button class="folder-hot folder-hot-relational" data-folder="relational" type="button" aria-label="Relational tab"></button>
        <article class="case-folder-dynamic-preview" id="folderPreview" aria-live="polite"></article>
        <button class="folder-hot folder-hot-folder-back" data-action="back" type="button" aria-label="Back"></button>
        <button class="folder-hot folder-hot-select" data-folder-next type="button" aria-label="Select file"></button>
        <button class="folder-hot folder-hot-load" data-folder-load type="button" aria-label="Load record"></button>
        <button class="folder-hot folder-hot-view" data-folder-load type="button" aria-label="View record"></button>
        <button class="folder-hot folder-hot-reviewed" data-folder-reviewed type="button" aria-label="Mark reviewed"></button>
        <button class="folder-hot folder-hot-evidence" data-folder-evidence type="button" aria-label="Open evidence"></button>
      </section>
    `,
  },
  anomaly: {
    mode: "ANOMALY LOADED",
    log: "Relational anomaly loaded. The asset can be named but not transferred.",
    html: `
      <section class="protocol-card protocol-card-anomaly">
        <div class="anomaly-mark">
          <span>023</span>
          <strong>Manual Review</strong>
        </div>
        <div class="anomaly-copy">
          <p class="protocol-kicker">Relational exception / Asset 023</p>
          <h2>Relation Cannot Be Inherited</h2>
          <div class="anomaly-lines">
            <div><span>Status</span><strong>Unresolved</strong></div>
            <div><span>System action</span><strong>Classification failed</strong></div>
            <div><span>Reason</span><strong>Meaning unavailable</strong></div>
          </div>
          <p>The archive can store contact, frequency, and witness notes. It cannot carry attachment.</p>
        </div>
        <div class="folder-actions">
          <button data-action="relational" type="button">Open relational record</button>
          <button data-action="reveal" type="button">Return to board</button>
        </div>
      </section>
    `,
  },
  materialRoom: {
    mode: roomData.materialRoom.mode,
    log: roomData.materialRoom.log,
    html: roomTemplate("materialRoom"),
  },
  digitalRoom: {
    mode: roomData.digitalRoom.mode,
    log: roomData.digitalRoom.log,
    html: roomTemplate("digitalRoom"),
  },
  relationalRoom: {
    mode: roomData.relationalRoom.mode,
    log: roomData.relationalRoom.log,
    html: roomTemplate("relationalRoom"),
  },
  material: {
    mode: "ORGANIC ASSETS",
    log: "Organic asset record retrieved. Video insert pending.",
    html: `
      <article class="file-card file-card-organic">
        <aside class="video-placeholder" aria-label="Organic assets video insert"><span>Play</span></aside>
      </article>
    `,
  },
  digital: {
    mode: "DIGITAL ESTATE",
    log: "Digital estate record retrieved. Video insert pending.",
    html: `
      <article class="file-card file-card-digital">
        <aside class="video-placeholder" aria-label="Digital estate video insert"><span>Play</span></aside>
      </article>
    `,
  },
  relational: {
    mode: "RELATIONAL ESTATE",
    log: "Relational estate record retrieved. Exception remains flagged.",
    html: `
      <article class="file-card file-card-relational">
        <aside class="video-placeholder" aria-label="Relational estate video insert"><span>Play</span></aside>
        <div class="choice-grid">
          <button data-choice="ARCHIVE">Archive</button>
          <button data-choice="TRANSFER">Transfer</button>
          <button data-choice="DELETE">Delete</button>
          <button data-choice="MANUAL REVIEW">Manual Review</button>
        </div>
      </article>
    `,
  },
  closed: {
    mode: "ACTION RECORDED",
    log: "Full inventory report generated. No error detected. Asset 023 remains unresolved.",
    html: `
      <h2>Full Inventory Report</h2>
      <p>All available procedures have been completed. No system error has been detected.</p>
      <div class="card">
        <div class="asset-row"><span>Organic assets</span><strong>Processed</strong></div>
        <div class="asset-row"><span>Digital estate</span><strong>Indexed</strong></div>
        <div class="asset-row"><span>Relational estate</span><strong class="warning">Unresolved</strong></div>
        <div class="asset-row"><span>Case status</span><strong>Administratively closed</strong></div>
      </div>
      <p class="warning">Asset 023 remains unresolved.</p>
      <p>Everything that could be recorded has been recorded. What remains is the part of a life no inventory can transfer.</p>
      <div class="ending-actions">
        <button type="button" onclick="location.reload()">REOPEN CASE</button>
        <a href="https://www.youtube.com/watch?v=hhO-_ufpGzw" target="_blank" rel="noopener">WATCH THE FILM</a>
      </div>
      <p class="ending-credit">Full Inventory · Yijianbing Zhang · Goldsmiths MA Computational Arts, 2026</p>
    `,
  },
};

const folderSections = {
  cover: `
    <p class="folder-preview-kicker">Cover selected</p>
    <h3>Subject file waiting</h3>
    <p>Choose a category from the left index.</p>
    <div class="folder-preview-list">
      <span>Organic</span><strong>Logged</strong>
      <span>Digital</span><strong>Indexed</strong>
      <span>Relational</span><strong class="warning">Unresolved</strong>
    </div>
  `,
  organic: `
    <p class="folder-preview-kicker">Organic / File 01</p>
    <h3>Body received</h3>
    <p>Organic material is entered into the settlement record.</p>
    <div class="folder-preview-list">
      <span>Lung tissue</span><strong>Logged</strong>
      <span>Cardiac tissue</span><strong>Pending</strong>
      <span>Residue</span><strong>Archived</strong>
    </div>
  `,
  digital: `
    <p class="folder-preview-kicker">Digital / File 02</p>
    <h3>Index complete</h3>
    <p>Accounts, archives, and residual data are compressed into record form.</p>
    <div class="folder-preview-list">
      <span>Accounts</span><strong>23</strong>
      <span>Archive state</span><strong>Compressed</strong>
      <span>Transfer status</span><strong>Pending</strong>
    </div>
  `,
  relational: `
    <p class="folder-preview-kicker warning">Relational / File 03</p>
    <h3>Manual review required</h3>
    <p>Contact is found. Meaning is unavailable.</p>
    <div class="folder-preview-list">
      <span>Asset</span><strong>023</strong>
      <span>Relation index</span><strong>R-09</strong>
      <span>Status</span><strong class="warning">Unresolved</strong>
    </div>
  `,
};

const folderOrder = ["cover", "organic", "digital", "relational"];
const folderNames = {
  cover: "Cover",
  organic: "Organic assets",
  digital: "Digital estate",
  relational: "Relational estate",
};
const folderRecordMap = {
  organic: "material",
  digital: "digital",
  relational: "relational",
};

function triggerScan() {
  scene.classList.remove("scanning");
  void scene.offsetWidth;
  scene.classList.add("scanning");
  window.setTimeout(() => scene.classList.remove("scanning"), 1000);
}

function typeLog(message) {
  if (logTimer) {
    window.clearInterval(logTimer);
  }

  const output = log.querySelector("span") || document.createElement("span");
  log.innerHTML = "&gt; ";
  log.append(output);
  output.textContent = "";

  let index = 0;
  logTimer = window.setInterval(() => {
    output.textContent = message.slice(0, index);
    index += 1;

    if (index > message.length) {
      window.clearInterval(logTimer);
      logTimer = null;
    }
  }, 14);
}

function animatePanel() {
  interfacePanel.classList.remove("switching");
  panelContent.classList.remove("switching");
  void panelContent.offsetWidth;
  interfacePanel.classList.add("switching");
  panelContent.classList.add("switching");

  window.setTimeout(() => {
    interfacePanel.classList.remove("switching");
  }, 460);
}

function render(key, options = {}) {
  const item = content[key];
  const hasPanel = panelScreens.has(key);
  currentPanel = key;
  document.body.dataset.panel = key;
  boardCards.forEach((card) => {
    card.classList.toggle("active", card.dataset.action === key);
  });
  document.body.classList.toggle("panel-open", hasPanel);
  panelMode.textContent = item.mode;
  panelContent.innerHTML = item.html;
  if (key === "caseFolder") {
    renderFolderSection("cover");
  }
  if (roomData[key]) {
    renderRoomProgress(key);
  }
  if (hasPanel) {
    animatePanel();
  } else {
    interfacePanel.classList.remove("switching");
    panelContent.classList.remove("switching");
  }
  typeLog(item.log);

  if (options.scan) {
    triggerScan();
  }
}

function renderFolderSection(key) {
  const preview = document.querySelector("#folderPreview");
  if (!preview) return;

  activeFolderSection = folderSections[key] ? key : "cover";
  preview.innerHTML = folderSections[activeFolderSection] || folderSections.cover;
  document.querySelectorAll("[data-folder]").forEach((button) => {
    button.classList.toggle("active", button.dataset.folder === activeFolderSection);
  });
}

function renderRoomProgress(key) {
  const room = roomData[key];
  const found = roomProgress[key] || new Set();
  const count = found.size;
  const isReady = count >= Math.min(3, room.clues.length);
  const activeView = roomViews[key] || "front";
  const roomScene = document.querySelector(`[data-room-scene="${key}"]`);

  if (!roomScene) return;

  const counter = roomScene.querySelector("[data-room-counter]");
  const note = roomScene.querySelector("[data-room-note]");
  const play = roomScene.querySelector("[data-room-play]");
  const viewLabel = roomScene.querySelector("[data-room-view-label]");

  roomScene.dataset.roomView = activeView;
  roomScene.classList.toggle("room-ready", isReady);
  roomScene.querySelectorAll("[data-room-clue]").forEach((button) => {
    const targetView = button.dataset.roomViewTarget || "front";
    button.classList.toggle("is-found", found.has(button.dataset.roomClue));
    button.classList.toggle("is-hidden-view", targetView !== activeView);
  });

  if (counter) {
    counter.textContent = `CLUES ${count}/${room.clues.length}`;
  }
  if (viewLabel) {
    viewLabel.textContent = `${activeView} view`;
  }
  if (note) {
    note.textContent = isReady ? room.ready : `Turn and inspect the ${activeView} side.`;
  }
  if (play) {
    play.textContent = isReady ? "Open testimony" : "Evidence locked";
  }
}

function enterRoomMap(button) {
  const key = button.dataset.room;
  const roomScene = document.querySelector(`[data-room-scene="${key}"]`);
  if (!roomScene) return;

  roomScene.dataset.roomStage = "map";
  renderRoomProgress(key);
  typeLog(`${roomData[key].mode}: map opened.`);
}

function turnRoom(button) {
  const key = button.dataset.room;
  const direction = button.dataset.roomTurn;
  const views = ["left", "front", "right"];
  const currentIndex = views.indexOf(roomViews[key] || "front");
  const nextIndex =
    direction === "left"
      ? Math.max(0, currentIndex - 1)
      : Math.min(views.length - 1, currentIndex + 1);

  roomViews[key] = views[nextIndex];
  renderRoomProgress(key);
  typeLog(`${roomData[key].mode}: ${views[nextIndex]} view.`);
}

function openClueBook(key, clue) {
  const roomScene = document.querySelector(`[data-room-scene="${key}"]`);
  if (!roomScene) return;

  const book = roomScene.querySelector("[data-clue-book]");
  if (!book) return;

  book.querySelector("[data-clue-title]").textContent = clue.label;
  book.querySelector("[data-clue-note]").textContent = clue.note;
  book.querySelector("[data-clue-story]").textContent = clue.story || clue.note;
  book.querySelector("[data-clue-kicker]").textContent = `${roomData[key].kicker} / ${clue.view || "front"} view`;
  const visual = book.querySelector("[data-clue-visual]");
  visual.innerHTML = "";
  if (clue.image) {
    const image = document.createElement("img");
    image.src = `./assets/${clue.image}`;
    image.alt = clue.label;
    visual.append(image);
  } else {
    visual.textContent = clue.label;
  }
  book.dataset.clue = clue.id;
  book.dataset.room = key;
  book.classList.remove("testimony-open");
  book.setAttribute("aria-hidden", "false");
  roomScene.classList.add("clue-book-open");
}

function closeClueBook(button) {
  const roomScene = button.closest("[data-room-scene]");
  if (!roomScene) return;

  const book = roomScene.querySelector("[data-clue-book]");
  if (book) {
    book.setAttribute("aria-hidden", "true");
  }
  roomScene.classList.remove("clue-book-open");
}

function recordRoomClue(button) {
  const key = button.dataset.room;
  const clue = button.dataset.roomClue;
  if (!roomData[key]) return;

  if (!roomProgress[key]) {
    roomProgress[key] = new Set();
  }
  roomProgress[key].add(clue);
  renderRoomProgress(key);
  const clueRecord = roomData[key].clues.find((item) => item.id === clue);
  if (clueRecord) {
    openClueBook(key, clueRecord);
  }
  typeLog(clueRecord?.log || button.dataset.note || "Clue recorded.");
}

function playRoomEvidence(button) {
  const key = button.dataset.room;
  const room = roomData[key];
  const found = roomProgress[key] || new Set();
  if (!room) return;

  if (found.size < Math.min(3, room.clues.length)) {
    typeLog("Evidence locked. Record more room clues first.");
    return;
  }

  openEvidence(room.evidence, "reveal");
}

function getRoomByEvidence(key) {
  return Object.values(roomData).find((room) => room.evidence === key);
}

function getRoomKeyByEvidence(key) {
  return Object.keys(roomData).find((roomKey) => roomData[roomKey].evidence === key);
}

function getFoundClueLabels(roomKey) {
  const found = roomProgress[roomKey] || new Set();
  const room = roomData[roomKey];
  if (!room) return [];
  return room.clues.filter((clue) => found.has(clue.id)).map((clue) => clue.label);
}

const questionPatterns = [
  {
    words: ["ok", "okay", "yes", "no", "hmm", "嗯", "啊", "好", "是", "不是"],
    answer: ({ witness }) => `${witness.role}: acknowledgement recorded. The testimony can continue, or you may ask about any recovered clue.`,
  },
  {
    words: ["hi", "hello", "hey", "你好", "嗨", "哈喽"],
    answer: ({ witness }) => `${witness.role} connected. Ask about this room, the recovered clues, BPAS, Asset 023, or what cannot be transferred.`,
  },
  {
    words: ["who are you", "what are you", "你是谁", "你是什么"],
    answer: ({ witness }) => witness.intro || `I am the ${witness.role} attached to this record. I can only answer from my part of the inventory.`,
  },
  {
    words: ["your name", "name", "叫什么"],
    answer: ({ witness }) => `Personal names are withheld here. This testimony is filed under ${witness.code}.`,
  },
  {
    words: ["are you ai", "ai", "language model", "chatbot", "机器人", "人工智能"],
    answer: ({ witness, foundLabels }) => `I behave like an archive language model, but my answers are built from recovered evidence: ${foundLabels.length ? foundLabels.join(", ") : "the current room record"}.`,
  },
  {
    words: ["help", "what can i ask", "how to ask", "commands", "帮助", "可以问什么", "怎么问"],
    answer: "You can ask: who are you, what happened here, who owns this, why Asset 023 failed, what a clue means, what BPAS does, or what this room failed to transfer.",
  },
  {
    words: ["tell me something", "tell me more", "say something", "say anything", "anything else", "more", "describe", "go on", "continue", "随便说", "多说点", "继续说", "讲讲", "说点什么"],
    answer: ({ room, witness, foundLabels }) => {
      const evidence = foundLabels.length ? `The recovered clues are ${foundLabels.join(", ")}.` : "The room record is incomplete.";
      return `${witness.role}: ${room.summary} ${evidence} Ask which part still refuses to become property.`;
    },
  },
  {
    words: ["thank", "thanks", "谢谢"],
    answer: "Acknowledged. Gratitude has been recorded, though the archive has no field for what it changes.",
  },
  {
    words: ["bye", "goodbye", "再见"],
    answer: "Testimony remains available until the evidence is filed. Nothing fully leaves the record.",
  },
  {
    words: ["what happened", "what is this", "what happened here", "explain", "about", "meaning", "mean", "story", "case", "talk", "speak", "情况", "发生", "什么意思", "故事"],
    answer: "This record shows conversion: a person is split into material, data, and relation so the institution can process what remains.",
  },
  {
    words: ["why", "why not", "how come", "because", "reason", "cause", "为什么", "原因"],
    answer: "Because the system only understands what can be named, moved, counted, or filed. Everything else becomes exception.",
  },
  {
    words: ["who", "whose", "owner", "ownership", "belong", "belongs", "right", "rights", "receive", "recipient", "谁", "归谁", "属于", "所有权"],
    answer: "The record can identify handlers, witnesses, and assets. It cannot identify who has the right to keep meaning.",
  },
  {
    words: ["asset 023", "023", "missing", "lost", "exception", "unresolved", "cannot transfer", "failed", "error", "找不到", "异常", "无法转移", "失败"],
    answer: "Asset 023 is not missing. It is the part of the person that cannot become property: attachment, relation, and meaning.",
  },
  {
    words: ["bpas", "system", "institution", "bureau", "archive", "agency", "machine", "process", "procedure", "系统", "机构", "档案", "流程"],
    answer: "BPAS is not a villain in the simple sense. It is an institution that works by reducing grief into usable categories.",
  },
  {
    words: ["inventory", "record", "file", "catalogue", "catalog", "list", "document", "paperwork", "清单", "记录", "文件", "表格"],
    answer: "The inventory is complete only on paper. Its completeness proves the opposite: some remains cannot be fully recorded.",
  },
  {
    words: ["dead", "death", "after death", "body after", "posthumous", "funeral", "死亡", "死后", "葬礼"],
    answer: "After death, the person does not vanish. They are redistributed into procedures, accounts, objects, witnesses, and unresolved claims.",
  },
  {
    words: ["can i", "should i", "what should", "next", "下一步"],
    answer: "Continue comparing the clues. The useful question is not what was found, but what each room failed to carry.",
  },
];

function matchesQuestion(text, words) {
  return words.some((word) => text.includes(word));
}

function resolvePatternAnswer(pattern, context) {
  return typeof pattern.answer === "function" ? pattern.answer(context) : pattern.answer;
}

function buildFallbackAnswer(room, witness, foundLabels, question) {
  const clueText = foundLabels.length ? foundLabels.join(", ") : "the current evidence";
  const prompt = question.trim();

  if (!prompt) {
    return `No question entered. The record still responds: review ${clueText}, then ask what the system failed to transfer.`;
  }

  const fallbackAnswers = [
    `The question is recorded as unclear, but ${clueText} still points to the same issue: ${room.summary}`,
    `${witness.role} cannot answer that directly. The available evidence suggests this: what can be processed is not the same as what can be understood.`,
    `The archive has no exact field for "${prompt}". It can only compare the question against ${clueText} and mark the unresolved remainder.`,
    `This question belongs to the gap between evidence and meaning. ${witness.line}`,
  ];

  const index = Math.abs([...prompt].reduce((total, char) => total + char.charCodeAt(0), 0)) % fallbackAnswers.length;
  return fallbackAnswers[index];
}

function advanceFolderSection() {
  const nextIndex = (folderOrder.indexOf(activeFolderSection) + 1) % folderOrder.length;
  renderFolderSection(folderOrder[nextIndex]);
  typeLog(`Selected file: ${folderNames[activeFolderSection]}.`);
}

function loadFolderRecord() {
  if (activeFolderSection === "cover") {
    renderFolderSection("organic");
    typeLog("Cover acknowledged. Organic file selected.");
    return;
  }

  render(folderRecordMap[activeFolderSection], { scan: true });
}

function openFolderEvidence() {
  const evidenceKey = folderRecordMap[activeFolderSection];
  if (!evidenceKey) {
    renderFolderSection("organic");
    typeLog("Select an asset file before opening evidence.");
    return;
  }

  openEvidence(evidenceKey);
}

function updateViewedCards() {
  boardCards.forEach((card) => {
    const room = roomData[card.dataset.action];
    const evidenceKey = room ? room.evidence : card.dataset.action;
    card.classList.toggle("viewed", viewedEvidence.has(evidenceKey));
  });
}

function resetToMenu(options = {}) {
  if (demoTimer) {
    window.clearTimeout(demoTimer);
    demoTimer = null;
  }

  document.body.classList.remove("processing");
  document.body.classList.remove("panel-open");
  document.body.classList.remove("video-open");
  document.body.classList.remove("evidence-open");
  document.body.classList.remove("evidence-ready", "evidence-testimony-ready");
  viewedEvidence.clear();
  Object.keys(roomProgress).forEach((key) => delete roomProgress[key]);
  Object.keys(roomViews).forEach((key) => {
    roomViews[key] = "front";
  });
  currentEvidence = null;
  evidenceReturnTarget = null;
  evidenceDialogueIndex = 0;
  updateViewedCards();
  boardCards.forEach((card) => card.classList.remove("active"));
  scene.classList.remove("revealed");
  scene.classList.remove("scanning");
  render("covered", options);
}

function revealObject() {
  document.body.classList.remove("video-open");
  scene.classList.add("revealed");
  render("reveal", { scan: true });
}

function openEvidence(key, returnTarget = key) {
  const evidence = evidenceLabels[key];
  if (!evidence) return;
  const roomKey = getRoomKeyByEvidence(key);
  const room = getRoomByEvidence(key);
  const witness = room?.witness;
  const dialogue = witness?.dialogue || [witness?.line].filter(Boolean);
  const foundLabels = getFoundClueLabels(roomKey);

  currentEvidence = key;
  evidenceReturnTarget = returnTarget;
  evidenceHasPlayed = false;
  evidenceDialogueIndex = 0;
  evidenceKicker.textContent = evidence.kicker;
  evidenceTitle.textContent = evidence.title;
  evidenceStatus.textContent = foundLabels.length
    ? `TESTIMONY BUILT FROM: ${foundLabels.join(" / ")}`
    : "TESTIMONY DECLASSIFIED.";
  evidenceStart.textContent = dialogue.length > 1 ? "CONTINUE TESTIMONY" : "FILE EVIDENCE";
  evidenceClose.textContent = returnTarget === "reveal" ? "RETURN TO BOARD" : "RETURN TO FILE";
  evidenceTestimony.setAttribute("aria-hidden", "true");
  evidenceTestimony.classList.remove("has-witness");
  evidenceWitnessImage.removeAttribute("src");
  evidenceWitnessImage.alt = "";
  evidenceWitnessCode.textContent = "";
  evidenceWitnessRole.textContent = "";
  evidenceWitnessLine.textContent = "";
  if (witness) {
    evidenceWitnessCode.textContent = witness.code;
    evidenceWitnessRole.textContent = witness.role;
    evidenceWitnessLine.textContent = dialogue[0] || witness.line;
    testimonyQuestion.value = "";
    testimonyQuestion.placeholder = "ask about " + (foundLabels[0] || "the record").toLowerCase() + "...";
    if (witness.image) {
      evidenceWitnessImage.src = `./assets/${witness.image}`;
      evidenceWitnessImage.alt = witness.role;
      evidenceTestimony.classList.add("has-witness");
    }
  }
  document.body.classList.remove("evidence-ready", "evidence-testimony-ready");
  document.body.classList.add("evidence-open");

  if (evidenceTimer) {
    window.clearInterval(evidenceTimer);
  }
  if (evidenceRevealTimer) {
    window.clearTimeout(evidenceRevealTimer);
  }

  evidenceRevealTimer = window.setTimeout(() => {
    if (currentEvidence !== key) return;
    evidenceTestimony.setAttribute("aria-hidden", "false");
    document.body.classList.add("evidence-testimony-ready");
  }, 120);
}

function advanceEvidenceDialogue() {
  if (!currentEvidence) return;

  const room = getRoomByEvidence(currentEvidence);
  const witness = room?.witness;
  const dialogue = witness?.dialogue || [witness?.line].filter(Boolean);
  const nextIndex = evidenceDialogueIndex + 1;

  if (nextIndex >= dialogue.length) {
    evidenceHasPlayed = true;
    closeEvidence();
    return;
  }

  evidenceDialogueIndex = nextIndex;
  evidenceWitnessLine.textContent = dialogue[evidenceDialogueIndex];
  evidenceStart.textContent = evidenceDialogueIndex >= dialogue.length - 1 ? "FILE EVIDENCE" : "CONTINUE TESTIMONY";
  typeLog(`${witness.role}: testimony line ${evidenceDialogueIndex + 1}/${dialogue.length}.`);
}

function answerEvidenceQuestion(question = "") {
  if (!currentEvidence) return;

  const roomKey = getRoomKeyByEvidence(currentEvidence);
  const room = roomData[roomKey];
  const witness = room?.witness;
  if (!room || !witness) return;

  const normalized = question.toLowerCase().trim();
  const foundLabels = getFoundClueLabels(roomKey);
  const foundClues = room.clues.filter((clue) => (roomProgress[roomKey] || new Set()).has(clue.id));
  const matchedClue = foundClues.find((clue) => {
    const label = clue.label.toLowerCase();
    return normalized.includes(label) || label.split(" ").some((word) => word.length > 3 && normalized.includes(word));
  });

  let answer = "";
  if (matchedClue) {
    answer = `${matchedClue.label}: ${matchedClue.story}`;
  } else {
    const matchedReply = Object.entries(witness.replies || {}).find(([keyword]) => normalized.includes(keyword));
    const matchedPattern = questionPatterns.find((pattern) => matchesQuestion(normalized, pattern.words));
    if (matchedReply) {
      answer = matchedReply[1];
    } else if (matchedPattern) {
      answer = resolvePatternAnswer(matchedPattern, { room, witness, foundLabels, question });
    } else if (normalized.includes("why") || normalized.includes("为什么")) {
      answer = "Because the system only understands what can be named, moved, counted, or filed. Everything else becomes exception.";
    } else if (normalized.includes("who") || normalized.includes("谁")) {
      answer = "The record can identify handlers, witnesses, and assets. It cannot identify who has the right to keep meaning.";
    } else {
      answer = buildFallbackAnswer(room, witness, foundLabels, question);
    }
  }

  evidenceWitnessLine.textContent = answer;
  evidenceStart.textContent = "FILE EVIDENCE";
  evidenceDialogueIndex = (witness.dialogue || []).length - 1;
  typeLog(`${witness.role}: answered investigator question.`);
}

function closeEvidence() {
  if (!currentEvidence) return;

  const key = currentEvidence;
  const returnTarget = evidenceReturnTarget || key;
  if (evidenceTimer) {
    window.clearInterval(evidenceTimer);
    evidenceTimer = null;
  }
  if (evidenceRevealTimer) {
    window.clearTimeout(evidenceRevealTimer);
    evidenceRevealTimer = null;
  }
  if (evidenceHasPlayed) {
    viewedEvidence.add(key);
  }
  currentEvidence = null;
  evidenceReturnTarget = null;
  evidenceHasPlayed = false;
  evidenceDialogueIndex = 0;
  document.body.classList.remove("evidence-open");
  document.body.classList.remove("evidence-ready", "evidence-testimony-ready");
  updateViewedCards();
  if (returnTarget === "reveal") {
    render("reveal", { scan: true });
  } else {
    render(returnTarget, { scan: true });
  }

  if (requiredEvidence.every((evidenceKey) => viewedEvidence.has(evidenceKey))) {
    window.setTimeout(() => {
      render("closed", { scan: true });
      typeLog("All evidence viewed. RELATIONAL EXCEPTION remains unresolved.");
    }, 900);
  }
}

document.addEventListener("click", (event) => {
  const playButton = event.target.closest(".video-placeholder");
  const roomClueButton = event.target.closest("[data-room-clue]");
  const roomEnterButton = event.target.closest("[data-room-enter]");
  const clueCloseButton = event.target.closest("[data-clue-close]");
  const roomPlayButton = event.target.closest("[data-room-play]");
  const roomTurnButton = event.target.closest("[data-room-turn]");
  const folderButton = event.target.closest("[data-folder]");
  const folderNextButton = event.target.closest("[data-folder-next]");
  const folderLoadButton = event.target.closest("[data-folder-load]");
  const folderReviewedButton = event.target.closest("[data-folder-reviewed]");
  const folderEvidenceButton = event.target.closest("[data-folder-evidence]");
  const actionButton = event.target.closest("[data-action]");
  const choiceButton = event.target.closest("[data-choice]");

  if (playButton) {
    openEvidence(currentPanel);
    return;
  }

  if (roomClueButton) {
    recordRoomClue(roomClueButton);
    return;
  }

  if (roomEnterButton) {
    enterRoomMap(roomEnterButton);
    return;
  }

  if (clueCloseButton) {
    closeClueBook(clueCloseButton);
    return;
  }

  if (roomPlayButton) {
    playRoomEvidence(roomPlayButton);
    return;
  }

  if (roomTurnButton) {
    turnRoom(roomTurnButton);
    return;
  }

  if (folderButton) {
    renderFolderSection(folderButton.dataset.folder);
    typeLog(`Case folder section opened: ${folderNames[activeFolderSection]}.`);
    return;
  }

  if (folderNextButton) {
    advanceFolderSection();
    return;
  }

  if (folderLoadButton) {
    loadFolderRecord();
    return;
  }

  if (folderReviewedButton) {
    document.body.classList.add("processing");
    typeLog(`${folderNames[activeFolderSection]} marked for review.`);
    window.setTimeout(() => {
      document.body.classList.remove("processing");
    }, 600);
    return;
  }

  if (folderEvidenceButton) {
    openFolderEvidence();
    return;
  }

  if (actionButton) {
    const action = actionButton.dataset.action;
    if (action === "reveal" || action === "new-recording") {
      revealObject();
      return;
    }
    if (action === "case-folder") {
      render("caseFolder", { scan: true });
      return;
    }
    if (action === "load-anomaly") {
      render("anomaly", { scan: true });
      return;
    }
    if (action === "back") {
      if (currentPanel === "reveal" || currentPanel === "caseFolder" || currentPanel === "anomaly") {
        resetToMenu({ scan: true });
      } else {
        revealObject();
      }
      return;
    }
    if (actionButton.classList.contains("board-card")) {
      boardCards.forEach((card) => card.classList.toggle("active", card === actionButton));
      window.setTimeout(() => {
        render(action, { scan: true });
      }, 260);
      return;
    }
    render(action, { scan: true });
  }

  if (choiceButton) {
    document.body.classList.add("processing");
    render("closed", { scan: true });
    typeLog(`${choiceButton.dataset.choice} recorded. Asset 023 remains unresolved.`);
    window.setTimeout(() => {
      document.body.classList.remove("processing");
    }, 900);
  }
});

document.addEventListener("mousemove", (event) => {
  const isInsideShell = Boolean(event.target.closest(".game-shell"));
  const isTarget = Boolean(
    event.target.closest("button, .video-placeholder, input, select, label"),
  );

  caseCursor.style.left = `${event.clientX}px`;
  caseCursor.style.top = `${event.clientY}px`;
  caseCursor.classList.toggle("is-visible", isInsideShell);
  caseCursor.classList.toggle("is-target", isInsideShell && isTarget);
});

document.addEventListener("mousedown", (event) => {
  if (event.button === 0 && event.target.closest(".game-shell")) {
    if (event.target.closest(".room-scene")) {
      playPickupSound();
    } else {
      playClickSound();
    }
  }
  caseCursor.classList.add("is-clicking");
});

document.addEventListener("mouseup", () => {
  caseCursor.classList.remove("is-clicking");
});

document.addEventListener("mouseleave", () => {
  caseCursor.classList.remove("is-visible", "is-target", "is-clicking");
});

evidenceOverlay.addEventListener("click", (event) => {
  if (event.target.closest("#testimonyQuestionForm")) {
    return;
  }

  if (event.target === evidenceStart || event.target.closest("#evidenceTestimony")) {
    advanceEvidenceDialogue();
    return;
  }

  if (event.target === evidenceOverlay || event.target === evidenceClose) {
    closeEvidence();
  }
});

testimonyQuestionForm.addEventListener("submit", (event) => {
  event.preventDefault();
  answerEvidenceQuestion(testimonyQuestion.value);
});

resetBtn.addEventListener("click", () => {
  resetToMenu({ scan: true });
});

function runDemoStep(sequence, index = 0) {
  if (index >= sequence.length) {
    demoTimer = null;
    return;
  }

  const step = sequence[index];

  if (step === "reveal") {
    revealObject();
  } else if (step === "manual") {
    document.body.classList.add("processing");
    render("closed", { scan: true });
    typeLog("MANUAL REVIEW recorded. Asset 023 remains unresolved.");
    window.setTimeout(() => {
      document.body.classList.remove("processing");
    }, 900);
    window.setTimeout(() => {
      resetToMenu();
    }, 5200);
  } else {
    render(step, { scan: true });
  }

  demoTimer = window.setTimeout(() => {
    runDemoStep(sequence, index + 1);
  }, step === "manual" ? 5200 : 3600);
}

demoBtn.addEventListener("click", () => {
  resetToMenu();

  demoTimer = window.setTimeout(() => {
    runDemoStep(["reveal", "assets", "files", "relational", "manual"]);
  }, 900);
});

tuneBtn.addEventListener("click", () => {
  tunePanel.classList.toggle("open");
});

closeTuneBtn.addEventListener("click", () => {
  tunePanel.classList.remove("open");
});

document.addEventListener("keydown", (event) => {
  if (event.key.toLowerCase() === "e") {
    tunePanel.classList.toggle("open");
  }
});

document.querySelectorAll("[data-var]").forEach((input) => {
  input.addEventListener("input", () => {
    const unit = input.dataset.unit || "";
    document.documentElement.style.setProperty(input.dataset.var, `${input.value}${unit}`);
  });
});

fontSelect.addEventListener("change", () => {
  document.body.classList.remove("font-serif", "font-typewriter", "font-bureau", "font-newspaper", "font-system");
  document.body.classList.add(`font-${fontSelect.value}`);
});

document.body.classList.add("font-serif");
resetToMenu();

window.addEventListener("pageshow", () => {
  resetToMenu();
});

// Launch onboarding
const onboarding = document.querySelector("#onboarding");
const onboardingBegin = document.querySelector("#onboardingBegin");
if (onboarding && onboardingBegin) {
  onboardingBegin.addEventListener("click", () => {
    onboarding.classList.add("is-dismissed");
    window.setTimeout(() => onboarding.remove(), 600);
  });
}
