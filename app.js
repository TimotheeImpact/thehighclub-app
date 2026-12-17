// The High Club - appli membres (bêta)
(function () {
  const api = window.THC;
  const $app = document.getElementById("app");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const lienSur = (u) => (/^https?:\/\//i.test(u || "") ? esc(u) : "");
  const initiales = (p) => esc(((p?.prenom || "")[0] || "") + ((p?.nom || "")[0] || "")).toUpperCase() || "·";
  const nomComplet = (p) => esc([p?.prenom, p?.nom].filter(Boolean).join(" ") || "Membre");
  const fmtDate = (d, opt) => new Date(d).toLocaleDateString("fr-FR", opt || { weekday: "long", day: "numeric", month: "long" });
  const fmtHeure = (d) => new Date(d).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const ilYa = (d) => {
    const s = (Date.now() - new Date(d)) / 1000;
    if (s < 60) return "à l'instant"; if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
    if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`; if (s < 7 * 86400) return `il y a ${Math.floor(s / 86400)} j`;
    return fmtDate(d, { day: "numeric", month: "short" });
  };
  const toast = (t) => { const e = document.createElement("div"); e.className = "toast"; e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), 2600); };

  const I = {
    actu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/></svg>',
    evt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    offre: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/></svg>',
    membres: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.8"/><path d="M17.5 14.3c2.2.4 3.6 2.2 4 4.7"/></svg>',
    profil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.2-7 8-7s7 2.5 8 7"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    retour: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 5l-7 7 7 7"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>',
  };
  I.parcours = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 20l6-12 4 7 3-4 5 9z"/><circle cx="17" cy="5" r="1.6"/></svg>';
  I.fermer = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const ONGLETS = [["actu", "Actu", I.actu], ["evenements", "Événements", I.evt], ["parcours", "Parcours", I.parcours], ["offres", "Offres", I.offre], ["membres", "Membres", I.membres]];

  const etat = { onglet: "actu", role: "membre", nonLus: 0, convOuverte: null, filtreOffre: "Toutes", recherche: "" };

  // ------------------------------------------------------------ CONNEXION
  function ecranConnexion() {
    let email = "";
    $app.innerHTML = `${api.demo ? '<div class="demo">Mode démo : données d\'exemple, tapez n\'importe quel code</div>' : ""}
      <div class="connexion">
        <img src="assets/logo.png" alt="The High Club">
        <p class="slogan">S'élever ensemble, jamais seul.</p>
        <p class="sur-titre">Le club des talents du secteur de l'immobilier</p>
        <p class="sous">Espace membres : connectez-vous avec votre code membre.</p>
        <form id="f1">
          <label for="email">Adresse e-mail</label>
          <input id="email" type="email" autocomplete="email" required placeholder="prenom.nom@exemple.com">
          <label for="code">Code membre</label>
          <input id="code" autocomplete="off" autocapitalize="characters" required placeholder="THC-XXXX">
          <div class="erreur" id="err"></div>
          <button class="btn plein" style="margin-top:8px">Continuer</button>
        </form>
        <form id="f2" hidden>
          <p class="sous" id="envoye"></p>
          <input id="otp" class="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="8" required placeholder="••••••">
          <div class="erreur" id="err2"></div>
          <button class="btn plein" style="margin-top:8px">Me connecter</button>
          <p style="text-align:center"><button type="button" class="lien" id="autre">Changer d'adresse</button></p>
        </form>
        <p class="meta" style="text-align:center;margin-top:30px">Pas encore de code ? Écrivez au bureau du club.</p>
      </div>`;
    const f1 = document.getElementById("f1"), f2 = document.getElementById("f2");
    f1.onsubmit = async (e) => {
      e.preventDefault();
      const b = f1.querySelector("button"); b.disabled = true; document.getElementById("err").textContent = "";
      email = document.getElementById("email").value.trim().toLowerCase();
      try {
        const ok = await api.verifierCode(email, document.getElementById("code").value);
        if (!ok) throw new Error("Ce code ne correspond pas à cette adresse.");
        await api.envoyerCode(email);
        f1.hidden = true; f2.hidden = false;
        document.getElementById("envoye").textContent = `Un e-mail vient d'être envoyé à ${email}. Cliquez sur le lien qu'il contient, ou saisissez ici le code reçu.`;
        document.getElementById("otp").focus();
      } catch (er) { document.getElementById("err").textContent = er.message || "Erreur, réessayez."; }
      b.disabled = false;
    };
    f2.onsubmit = async (e) => {
      e.preventDefault();
      const b = f2.querySelector("button"); b.disabled = true;
      try { await api.validerOtp(email, document.getElementById("otp").value); await demarrer(); }
      catch (er) { document.getElementById("err2").textContent = "Code incorrect ou expiré."; b.disabled = false; }
    };
    document.getElementById("autre").onclick = () => { f2.hidden = true; f1.hidden = false; };
  }

  // ------------------------------------------------------------ STRUCTURE
  function cadre(titre, contenu, opts = {}) {
    $app.innerHTML = `${api.demo ? '<div class="demo">Mode démo : données d\'exemple</div>' : ""}
      <header class="barre">
        ${opts.retour ? `<button class="icone" id="retour" aria-label="Retour">${I.retour}</button>` : '<img src="assets/logo.png" alt="">'}
        <h1>${titre}</h1>
        ${opts.droite || ""}
        ${opts.retour ? "" : `<button class="icone" id="ouvrir-chat" aria-label="Messages">${I.chat}${etat.nonLus ? `<span class="pastille">${etat.nonLus}</span>` : ""}</button><button class="icone ${etat.onglet === "profil" ? "or" : ""}" id="ouvrir-profil" aria-label="Mon profil">${I.profil}</button>`}
      </header>
      <main id="contenu">${contenu}</main>
      ${opts.sansOnglets ? "" : `<nav class="onglets">${ONGLETS.map(([k, l, i]) => `<button data-o="${k}" class="${etat.onglet === k ? "actif" : ""}">${i}${l}</button>`).join("")}</nav>`}`;
    $app.querySelectorAll("nav.onglets button").forEach((b) => (b.onclick = () => { etat.onglet = b.dataset.o; afficher(); }));
    const oc = document.getElementById("ouvrir-chat"); if (oc) oc.onclick = () => { etat.onglet = "messages"; afficher(); };
    const op = document.getElementById("ouvrir-profil"); if (op) op.onclick = () => { etat.onglet = "profil"; afficher(); };
    const r = document.getElementById("retour"); if (r) r.onclick = opts.retour;
    window.scrollTo(0, 0);
  }

  function feuille(html, init) {
    const v = document.createElement("div"); v.className = "voile";
    v.innerHTML = `<div class="feuille"><div class="poignee"></div>${html}</div>`;
    v.onclick = (e) => { if (e.target === v) v.remove(); };
    document.body.appendChild(v); if (init) init(v.querySelector(".feuille"), () => v.remove());
    return v;
  }

  // Petite fenêtre de confirmation (remplace confirm/prompt, bloqués dans certaines webviews)
  const demander = (texte, { saisie = false, ok = "Confirmer" } = {}) => new Promise((res) => {
    let rendu = false;
    const v = feuille(`<p style="font-size:17px;margin:4px 0 14px">${esc(texte)}</p>${saisie ? '<textarea id="dm-t"></textarea>' : ""}
      <div class="actions"><button class="btn" id="dm-ok">${esc(ok)}</button><button class="btn ligne" id="dm-non">Annuler</button></div>`, (el, fermer) => {
      el.querySelector("#dm-ok").onclick = () => { rendu = true; const t = saisie ? el.querySelector("#dm-t").value : true; fermer(); res(t); };
      el.querySelector("#dm-non").onclick = () => { rendu = true; fermer(); res(saisie ? null : false); };
    });
    v.addEventListener("click", (e) => { if (e.target === v && !rendu) res(saisie ? null : false); });
  });
  window.thcDemander = demander;

  const boutonAdmin = (quoi) => (etat.role === "admin" ? `<button class="icone" id="ajouter" aria-label="Publier">${I.plus}</button>` : "");

  async function afficher() {
    const o = etat.onglet;
    if (o === "actu") return vueActu();
    if (o === "evenements") return vueEvenements();
    if (o === "offres") return vueOffres();
    if (o === "membres") return vueMembres();
    if (o === "profil") return vueProfil();
    if (o === "messages") return vueMessages();
    if (o === "parcours") { const ctx = { cadre, etat }; return etat.parcoursOuvert ? window.pageParcours(ctx, etat.parcoursOuvert) : window.vueParcours(ctx); }
  }

  // ------------------------------------------------------------ ACTU
  async function vueActu() {
    cadre("Actu", '<p class="vide">Chargement…</p>', { droite: boutonAdmin() });
    const [actus, evts] = await Promise.all([api.actus(), api.evenements()]);
    const prochain = evts[0];
    document.getElementById("contenu").innerHTML = `
      ${prochain ? `<div class="titre-section">Prochain rendez-vous</div>${carteEvt(prochain)}` : ""}
      <div class="titre-section">Les nouvelles du club</div>
      ${actus.length ? actus.map((a) => `<div class="carte">
          <div class="meta">${ilYa(a.publie_le)}</div><h3>${esc(a.titre)}</h3>
          ${a.texte ? `<p class="texte">${esc(a.texte)}</p>` : ""}
          ${lienSur(a.lien) ? `<div class="actions"><a class="btn ligne petit" href="${lienSur(a.lien)}" target="_blank" rel="noopener">En savoir plus</a></div>` : ""}
          ${etat.role === "admin" ? `<div class="actions"><button class="lien" data-suppr="actus:${a.id}">Supprimer</button></div>` : ""}
        </div>`).join("") : '<p class="vide">Rien de neuf pour le moment.</p>'}`;
    brancherSuppr(vueActu);
    brancherAjout("actus", vueActu);
  }

  // ------------------------------------------------------------ EVENEMENTS
  function carteEvt(e) {
    const d = new Date(e.debut);
    return `<div class="carte">
      <div class="date-bloc"><b>${d.getDate()}</b><span>${d.toLocaleDateString("fr-FR", { month: "short" })}</span></div>
      <h3>${esc(e.titre)}</h3>
      <div class="meta">${fmtDate(e.debut)} · ${fmtHeure(e.debut)}${e.fin ? " - " + fmtHeure(e.fin) : ""}${e.lieu ? " · " + esc(e.lieu) : ""}</div>
      <div style="clear:both"></div>
      ${e.description ? `<p class="texte">${esc(e.description)}</p>` : ""}
      <div class="actions">
        ${lienSur(e.lien) ? `<a class="btn petit" href="${lienSur(e.lien)}" target="_blank" rel="noopener">S'inscrire</a>` : ""}
        <button class="btn ligne petit" data-ics="${e.id}">Ajouter à mon agenda</button>
        ${etat.role === "admin" ? `<button class="lien" data-suppr="evenements:${e.id}">Supprimer</button>` : ""}
      </div></div>`;
  }
  async function vueEvenements() {
    cadre("Événements", '<p class="vide">Chargement…</p>', { droite: boutonAdmin() });
    const evts = await api.evenements();
    document.getElementById("contenu").innerHTML = evts.length ? evts.map(carteEvt).join("") : '<p class="vide">Aucun événement à venir.</p>';
    document.querySelectorAll("[data-ics]").forEach((b) => (b.onclick = () => ics(evts.find((x) => String(x.id) === b.dataset.ics))));
    brancherSuppr(vueEvenements);
    brancherAjout("evenements", vueEvenements);
  }
  function ics(e) {
    const f = (d) => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const fin = e.fin || new Date(new Date(e.debut).getTime() + 2 * 3600e3).toISOString();
    const t = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//The High Club//FR", "BEGIN:VEVENT", `UID:thc-${e.id}@thehighclub`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(e.debut)}`, `DTEND:${f(fin)}`,
      `SUMMARY:${(e.titre || "").replace(/[,;]/g, " ")}`, `LOCATION:${(e.lieu || "").replace(/[,;]/g, " ")}`, `DESCRIPTION:${(e.description || "").replace(/\n/g, "\\n").replace(/[,;]/g, " ")}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([t], { type: "text/calendar" })); a.download = "the-high-club.ics"; a.click();
  }

  // ------------------------------------------------------------ OFFRES
  async function vueOffres() {
    cadre("Offres", '<p class="vide">Chargement…</p>', { droite: boutonAdmin() });
    const offres = await api.offres();
    const types = ["Toutes", ...new Set(offres.map((o) => o.type))];
    const rendu = () => {
      const liste = offres.filter((o) => etat.filtreOffre === "Toutes" || o.type === etat.filtreOffre);
      document.getElementById("contenu").innerHTML = `
        <div class="filtres">${types.map((t) => `<button data-t="${esc(t)}" class="${t === etat.filtreOffre ? "actif" : ""}">${esc(t)}</button>`).join("")}</div>
        ${liste.length ? liste.map((o) => `<div class="carte">
            <span class="etiquette">${esc(o.type)}</span>
            <h3>${esc(o.titre)}</h3>
            <div class="meta"><span class="or">${esc(o.entreprise)}</span>${o.lieu ? " · " + esc(o.lieu) : ""} · ${ilYa(o.publie_le)}</div>
            ${o.description ? `<p class="texte">${esc(o.description)}</p>` : ""}
            <div class="actions">
              ${lienSur(o.lien) ? `<a class="btn petit" href="${lienSur(o.lien)}" target="_blank" rel="noopener">Postuler</a>` : ""}
              ${o.contact_id && o.contact_id !== api.moi() ? `<button class="btn ligne petit" data-ecrire="${esc(o.contact_id)}">Écrire au contact</button>` : ""}
              ${etat.role === "admin" ? `<button class="lien" data-suppr="offres:${o.id}">Supprimer</button>` : ""}
            </div></div>`).join("") : '<p class="vide">Aucune offre pour le moment.</p>'}`;
      document.querySelectorAll("[data-t]").forEach((b) => (b.onclick = () => { etat.filtreOffre = b.dataset.t; rendu(); }));
      document.querySelectorAll("[data-ecrire]").forEach((b) => (b.onclick = () => ecrireA(b.dataset.ecrire)));
      brancherSuppr(vueOffres);
    };
    rendu();
    brancherAjout("offres", vueOffres);
  }

  // ------------------------------------------------------------ MEMBRES
  async function avatar(p, grand) {
    if (p?.photo) { const u = await api.url("photos", p.photo); if (u) return `<div class="avatar${grand ? " grand" : ""}"><img src="${esc(u)}" alt=""></div>`; }
    return `<div class="avatar${grand ? " grand" : ""}">${initiales(p)}</div>`;
  }
  async function vueMembres() {
    cadre("Membres", '<p class="vide">Chargement…</p>');
    const tous = (await api.profils()).filter((p) => p.id !== api.moi());
    const avatars = await Promise.all(tous.map((p) => avatar(p)));
    const rendu = () => {
      const q = etat.recherche.toLowerCase();
      const liste = tous.map((p, i) => [p, avatars[i]]).filter(([p]) => !q || [p.prenom, p.nom, p.titre, p.entreprise, p.ville, ...(p.centres || [])].join(" ").toLowerCase().includes(q));
      document.getElementById("liste").innerHTML = liste.length ? liste.map(([p, av]) => `<div class="carte membre" data-id="${esc(p.id)}">${av}
          <div class="infos"><b>${nomComplet(p)}</b><div class="meta">${esc(p.titre || "")}${p.entreprise ? " · " + esc(p.entreprise) : ""}</div></div></div>`).join("")
        : '<p class="vide">Aucun membre trouvé.</p>';
      document.querySelectorAll(".membre[data-id]").forEach((c) => (c.onclick = () => ficheMembre(c.dataset.id)));
    };
    document.getElementById("contenu").innerHTML = `<input id="rech" type="search" placeholder="Rechercher un nom, une entreprise, un secteur…" value="${esc(etat.recherche)}">
      <p class="meta" style="margin:10px 2px">${tous.length + 1} membres</p><div id="liste"></div>`;
    document.getElementById("rech").oninput = (e) => { etat.recherche = e.target.value; rendu(); };
    rendu();
  }
  async function ficheMembre(id) {
    const p = await api.profil(id); if (!p) return;
    const cv = p.cv ? await api.url("cv", p.cv) : "";
    feuille(`<div class="fiche">${await avatar(p, true)}
        <h2>${nomComplet(p)}</h2>
        <p class="meta">${esc(p.titre || "")}${p.entreprise ? " · " + esc(p.entreprise) : ""}${p.ville ? " · " + esc(p.ville) : ""}</p>
        <div>${(p.centres || []).map((c) => `<span class="etiquette">${esc(c)}</span>`).join("")}</div>
        ${p.bio ? `<p class="texte">${esc(p.bio)}</p>` : ""}
        ${(p.experiences || []).length ? `<div class="titre-section" style="text-align:left">Expériences</div>${p.experiences.map((x) => `<div class="ligne-xp"><b>${esc(x.poste)}</b><div class="meta">${esc(x.entreprise)} · ${esc(x.debut)}${x.fin ? " - " + esc(x.fin) : " - aujourd'hui"}</div></div>`).join("")}` : ""}
        ${(p.formations || []).length ? `<div class="titre-section" style="text-align:left">Formation</div>${p.formations.map((x) => `<div class="ligne-xp"><b>${esc(x.diplome)}</b><div class="meta">${esc(x.ecole)}${x.annee ? " · " + esc(x.annee) : ""}</div></div>`).join("")}` : ""}
        <div class="actions" style="justify-content:center;margin-top:18px">
          <button class="btn" id="ecrire">${I.chat} Écrire</button>
          ${lienSur(p.linkedin) ? `<a class="btn ligne" href="${lienSur(p.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>` : ""}
          ${cv ? `<a class="btn ligne" href="${esc(cv)}" target="_blank" rel="noopener">CV</a>` : ""}
        </div>
        <p style="margin-top:18px"><button class="lien" id="signaler">Signaler</button> <button class="lien" id="bloquer">Bloquer</button></p>
      </div>`, (el, fermer) => {
      el.querySelector("#ecrire").onclick = () => { fermer(); ecrireA(id); };
      el.querySelector("#signaler").onclick = async () => { const r = await demander("Pourquoi signalez-vous ce membre ?", { saisie: true, ok: "Signaler" }); if (r !== null) { await api.signaler(id, null, r); toast("Merci, le bureau va regarder."); fermer(); } };
      el.querySelector("#bloquer").onclick = async () => { if (await demander("Bloquer ce membre ? Il ne pourra plus vous écrire.", { ok: "Bloquer" })) { await api.bloquer(id); toast("Membre bloqué."); fermer(); } };
    });
  }

  // ------------------------------------------------------------ MESSAGES
  async function ecrireA(id) { const cid = await api.ouvrirConversation(id); etat.convOuverte = cid; etat.onglet = "messages"; afficher(); }
  async function vueMessages() {
    if (etat.convOuverte) return vueConversation(etat.convOuverte);
    cadre("Messages", '<p class="vide">Chargement…</p>', { retour: () => { etat.onglet = "membres"; afficher(); }, sansOnglets: false });
    const convs = await api.conversations();
    const avs = await Promise.all(convs.map((c) => avatar(c.autre)));
    document.getElementById("contenu").innerHTML = convs.length ? convs.map((c, i) => `<div class="conv ${c.non_lus ? "non-lu" : ""}" data-c="${c.id}">${avs[i]}
        <div class="infos"><b>${nomComplet(c.autre)}</b><div class="apercu">${c.dernier ? (c.dernier.auteur === api.moi() ? "Vous : " : "") + esc(c.dernier.texte) : "Nouvelle conversation"}</div></div>
        <div class="meta">${c.dernier ? ilYa(c.dernier.envoye_le) : ""}${c.non_lus ? ` <span class="pastille" style="position:static;display:inline-grid">${c.non_lus}</span>` : ""}</div></div>`).join("")
      : '<p class="vide">Aucune conversation.<br>Ouvrez l\'annuaire et écrivez à un membre.</p><p style="text-align:center"><button class="btn" id="vers-membres">Voir les membres</button></p>';
    document.querySelectorAll("[data-c]").forEach((d) => (d.onclick = () => { etat.convOuverte = Number(d.dataset.c); vueConversation(etat.convOuverte); }));
    const vm = document.getElementById("vers-membres"); if (vm) vm.onclick = () => { etat.onglet = "membres"; afficher(); };
  }
  async function vueConversation(cid) {
    const convs = await api.conversations();
    const c = convs.find((x) => x.id === cid) || { autre: {} };
    cadre(nomComplet(c.autre), '<div class="fil" id="fil"></div>', { retour: () => { etat.convOuverte = null; vueMessages(); }, sansOnglets: true });
    const fil = document.getElementById("fil");
    const bulle = (m) => `<div class="bulle ${m.auteur === api.moi() ? "moi" : "lui"}">${esc(m.texte)}<small>${fmtHeure(m.envoye_le)}</small></div>`;
    fil.innerHTML = (await api.messages(cid)).map(bulle).join("") || '<p class="vide">Dites bonjour !</p>';
    const bas = () => window.scrollTo(0, document.body.scrollHeight);
    bas();
    await api.marquerLu(cid); majNonLus();
    const saisie = document.createElement("form"); saisie.className = "saisie";
    saisie.innerHTML = `<textarea id="msg" rows="1" placeholder="Votre message…" maxlength="2000"></textarea><button class="btn">Envoyer</button>`;
    document.body.appendChild(saisie);
    const ta = saisie.querySelector("textarea");
    saisie.onsubmit = async (e) => {
      e.preventDefault(); const t = ta.value.trim(); if (!t) return;
      ta.value = ""; try { await api.envoyer(cid, t); } catch (er) { toast("Message non envoyé."); ta.value = t; }
    };
    ta.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && window.innerWidth > 700) { e.preventDefault(); saisie.requestSubmit(); } };
    etat.surMessage = (m) => {
      if (m.conversation_id !== cid || !document.body.contains(fil)) return false;
      if (fil.querySelector(".vide")) fil.innerHTML = "";
      fil.insertAdjacentHTML("beforeend", bulle(m)); bas();
      if (m.auteur !== api.moi()) api.marquerLu(cid);
      return true;
    };
    // la barre de saisie disparaît quand on quitte la conversation
    const obs = new MutationObserver(() => { if (!document.body.contains(fil)) { saisie.remove(); obs.disconnect(); } });
    obs.observe($app, { childList: true });
  }
  async function majNonLus() {
    const convs = await api.conversations();
    etat.nonLus = convs.reduce((s, c) => s + c.non_lus, 0);
    const b = document.getElementById("ouvrir-chat");
    if (b) b.innerHTML = I.chat + (etat.nonLus ? `<span class="pastille">${etat.nonLus}</span>` : "");
  }

  // ------------------------------------------------------------ PROFIL
  async function vueProfil() {
    cadre("Mon profil", '<p class="vide">Chargement…</p>');
    const p = (await api.profil(api.moi())) || {};
    const xp = p.experiences || [], fo = p.formations || [];
    const ligneXp = (x = {}) => `<div class="carte xp"><div class="rangee"><input placeholder="Poste" data-k="poste" value="${esc(x.poste)}"><input placeholder="Entreprise" data-k="entreprise" value="${esc(x.entreprise)}"></div>
      <div class="rangee" style="margin-top:8px"><input placeholder="Début (2024)" data-k="debut" value="${esc(x.debut)}"><input placeholder="Fin (vide = en poste)" data-k="fin" value="${esc(x.fin)}"></div><button type="button" class="lien suppr-l">Retirer</button></div>`;
    const ligneFo = (x = {}) => `<div class="carte fo"><input placeholder="Diplôme" data-k="diplome" value="${esc(x.diplome)}">
      <div class="rangee" style="margin-top:8px"><input placeholder="École" data-k="ecole" value="${esc(x.ecole)}"><input placeholder="Année" data-k="annee" value="${esc(x.annee)}"></div><button type="button" class="lien suppr-l">Retirer</button></div>`;
    document.getElementById("contenu").innerHTML = `<form id="fp">
      <div class="fiche">${await avatar(p, true)}<label class="btn ligne petit" style="display:inline-flex;margin:0">Changer la photo<input type="file" id="photo" accept="image/*" hidden></label></div>
      <div class="rangee"><div><label>Prénom</label><input name="prenom" value="${esc(p.prenom)}"></div><div><label>Nom</label><input name="nom" value="${esc(p.nom)}"></div></div>
      <label>Poste actuel</label><input name="titre" value="${esc(p.titre)}" placeholder="Analyste investissement">
      <label>Entreprise ou école</label><input name="entreprise" value="${esc(p.entreprise)}">
      <label>Ville</label><input name="ville" value="${esc(p.ville)}">
      <label>En quelques mots</label><textarea name="bio" maxlength="600">${esc(p.bio)}</textarea>
      <label>Secteurs qui vous intéressent (séparés par des virgules)</label><input name="centres" value="${esc((p.centres || []).join(", "))}" placeholder="Bureaux, Data centers, Résidentiel">
      <label>Lien LinkedIn</label><input name="linkedin" type="url" value="${esc(p.linkedin)}" placeholder="https://www.linkedin.com/in/...">
      <div class="titre-section">Expériences</div><div id="xps">${xp.map(ligneXp).join("")}</div>
      <button type="button" class="btn ligne petit" id="add-xp">${I.plus} Ajouter une expérience</button>
      <div class="titre-section">Formation</div><div id="fos">${fo.map(ligneFo).join("")}</div>
      <button type="button" class="btn ligne petit" id="add-fo">${I.plus} Ajouter une formation</button>
      <div class="titre-section">CV</div>
      <p class="meta">${p.cv ? "Un CV est en ligne, visible des seuls membres." : "Aucun CV. PDF, 5 Mo maximum."}</p>
      <label class="btn ligne petit" style="display:inline-flex">${p.cv ? "Remplacer le CV" : "Ajouter mon CV"}<input type="file" id="cv" accept="application/pdf" hidden></label>
      <label class="case"><input type="checkbox" name="visible" ${p.visible !== false ? "checked" : ""}> Apparaître dans l'annuaire des membres</label>
      <button class="btn plein" style="margin-top:22px">Enregistrer</button>
      <p style="text-align:center;margin-top:24px"><button type="button" class="lien" id="deco">Me déconnecter</button></p>
      <p class="meta" style="text-align:center">Vos coordonnées ne sont jamais affichées : les membres vous contactent par la messagerie de l'appli.</p>
    </form>`;
    const brancherRetirer = () => document.querySelectorAll(".suppr-l").forEach((b) => (b.onclick = () => b.parentElement.remove()));
    document.getElementById("add-xp").onclick = () => { document.getElementById("xps").insertAdjacentHTML("beforeend", ligneXp()); brancherRetirer(); };
    document.getElementById("add-fo").onclick = () => { document.getElementById("fos").insertAdjacentHTML("beforeend", ligneFo()); brancherRetirer(); };
    brancherRetirer();
    const lire = (sel) => [...document.querySelectorAll(sel)].map((c) => Object.fromEntries([...c.querySelectorAll("[data-k]")].map((i) => [i.dataset.k, i.value.trim()]))).filter((o) => Object.values(o).some(Boolean));
    document.getElementById("photo").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 2e6) return toast("Photo trop lourde (2 Mo max)."); await api.sauverProfil({ photo: await api.deposer("photos", f) }); toast("Photo mise à jour."); vueProfil(); };
    document.getElementById("cv").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 5e6) return toast("CV trop lourd (5 Mo max)."); await api.sauverProfil({ cv: await api.deposer("cv", f) }); toast("CV en ligne."); vueProfil(); };
    document.getElementById("deco").onclick = async () => { await api.deconnexion(); ecranConnexion(); };
    document.getElementById("fp").onsubmit = async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const li = String(fd.get("linkedin") || "").trim();
      try {
        await api.sauverProfil({
          prenom: fd.get("prenom").trim(), nom: fd.get("nom").trim(), titre: fd.get("titre").trim(), entreprise: fd.get("entreprise").trim(),
          ville: fd.get("ville").trim(), bio: fd.get("bio").trim(), linkedin: /^https?:\/\//i.test(li) ? li : "",
          centres: String(fd.get("centres")).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 8),
          experiences: lire("#xps .xp"), formations: lire("#fos .fo"), visible: fd.get("visible") === "on",
        });
        toast("Profil enregistré.");
      } catch (er) { toast("Erreur, réessayez."); }
    };
  }

  // ------------------------------------------------------------ ADMIN
  function brancherSuppr(apres) {
    document.querySelectorAll("[data-suppr]").forEach((b) => (b.onclick = async () => {
      const [t, id] = b.dataset.suppr.split(":"); if (!(await demander("Supprimer cette publication ?", { ok: "Supprimer" }))) return;
      await api.supprimer(t, Number(id)); toast("Supprimé."); apres();
    }));
  }
  function brancherAjout(table, apres) {
    const b = document.getElementById("ajouter"); if (!b) return;
    const champs = {
      actus: `<label>Titre</label><input name="titre" required><label>Texte</label><textarea name="texte"></textarea><label>Lien (facultatif)</label><input name="lien" type="url">`,
      evenements: `<label>Titre</label><input name="titre" required><div class="rangee"><div><label>Début</label><input name="debut" type="datetime-local" required></div><div><label>Fin</label><input name="fin" type="datetime-local"></div></div>
        <label>Lieu</label><input name="lieu"><label>Description</label><textarea name="description"></textarea><label>Lien d'inscription</label><input name="lien" type="url">`,
      offres: `<label>Intitulé</label><input name="titre" required><label>Entreprise</label><input name="entreprise" required>
        <div class="rangee"><div><label>Type</label><select name="type">${["CDI", "CDD", "Stage", "Alternance", "VIE", "Freelance"].map((t) => `<option>${t}</option>`).join("")}</select></div><div><label>Lieu</label><input name="lieu"></div></div>
        <label>Description</label><textarea name="description"></textarea><label>Lien pour postuler</label><input name="lien" type="url">`,
    }[table];
    b.onclick = () => feuille(`<h2>Publier</h2><form id="fa">${champs}<button class="btn plein" style="margin-top:18px">Publier</button></form>`, (el, fermer) => {
      el.querySelector("#fa").onsubmit = async (e) => {
        e.preventDefault(); const o = Object.fromEntries([...new FormData(e.target)].filter(([, v]) => String(v).trim()));
        if (o.debut) o.debut = new Date(o.debut).toISOString(); if (o.fin) o.fin = new Date(o.fin).toISOString();
        try { await api.publier(table, o); fermer(); toast("Publié."); apres(); } catch (er) { toast("Erreur : " + (er.message || "")); }
      };
    });
  }

  // ------------------------------------------------------------ DEMARRAGE
  async function demarrer() {
    try { etat.role = (await api.role()) || "membre"; } catch (e) { etat.role = "membre"; }
    api.ecouterMessages((m) => { if (!(etat.surMessage && etat.surMessage(m))) majNonLus(); });
    await majNonLus();
    afficher();
  }
  (async () => {
    if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
    (await api.session()) ? demarrer() : ecranConnexion();
  })();
})();
