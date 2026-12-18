// The High Club - appli membres
(function () {
  const api = window.THC;
  const $app = document.getElementById("app");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const lienSur = (u) => (/^https?:\/\//i.test(u || "") ? esc(u) : "");
  const initiales = (p) => esc(((p?.prenom || "")[0] || "") + ((p?.nom || "")[0] || "")).toUpperCase() || "·";
  const nomComplet = (p) => esc([p?.prenom, p?.nom].filter(Boolean).join(" ") || "Membre");
  const TZ = "Europe/Paris"; // le club est à Paris : heures toujours affichées à l'heure de Paris
  const fmtDate = (d, opt) => new Date(d).toLocaleDateString("fr-FR", { timeZone: TZ, ...(opt || { weekday: "long", day: "numeric", month: "long" }) });
  const fmtHeure = (d) => new Date(d).toLocaleTimeString("fr-FR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
  const ilYa = (d) => {
    const s = (Date.now() - new Date(d)) / 1000;
    if (s < 60) return "À l'instant"; if (s < 3600) return `Il y a ${Math.floor(s / 60)} min`;
    if (s < 86400) return `Il y a ${Math.floor(s / 3600)} h`; if (s < 7 * 86400) return fmtDate(d, { weekday: "long" });
    return fmtDate(d, { day: "numeric", month: "short" });
  };
  const vibre = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const toast = (t) => { document.querySelectorAll(".toast").forEach((x) => x.remove()); const e = document.createElement("div"); e.className = "toast"; e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), 2200); };
  window.thcToast = toast;

  // Icônes au trait fin, façon SF Symbols (les parties .plein se remplissent sur l'onglet actif)
  const sv = (d, w = 1.6) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const I = {
    actu: sv('<rect class="plein" x="3.5" y="4.5" width="17" height="15" rx="3"/><path class="creux" d="M7.5 9h9M7.5 12.5h9M7.5 16h5"/>'),
    evt: sv('<rect class="plein" x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    parcours: sv('<path class="plein" d="M12 3.5 2.5 8.5 12 13.5l9.5-5z"/><path d="M6 10.5v5c0 1.6 2.7 3 6 3s6-1.4 6-3v-5M21.5 8.5v6"/>'),
    offres: sv('<rect class="plein" x="3" y="7.5" width="18" height="12.5" rx="3"/><path d="M8.5 7.5V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5"/>'),
    membres: sv('<circle class="plein" cx="9" cy="8" r="3.5"/><path class="plein" d="M2.5 19.5c.6-3.6 3.2-5.6 6.5-5.6s5.9 2 6.5 5.6z"/><circle cx="17" cy="9" r="2.7"/><path d="M17 14c2.4.1 4 1.9 4.5 5"/>'),
    chat: sv('<path d="M12 4c4.7 0 8.5 3 8.5 6.8s-3.8 6.7-8.5 6.7c-.9 0-1.8-.1-2.6-.3L5 19.5l1-3.4C4.4 14.9 3.5 13 3.5 10.8 3.5 7 7.3 4 12 4z"/>'),
    profil: sv('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3.2"/><path d="M6.2 18.3c1.2-2.2 3.3-3.4 5.8-3.4s4.6 1.2 5.8 3.4"/>'),
    retour: sv('<path d="M15 4.5 7.5 12l7.5 7.5"/>', 2.4),
    plus: sv('<path d="M12 5v14M5 12h14"/>', 2),
    loupe: sv('<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>', 2),
    chevron: '<svg class="chevron" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m1 1 6 6-6 6"/></svg>',
    fleche: sv('<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/>', 2.4),
    coche: '<svg class="coche" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    fermer: sv('<path d="M6 6l12 12M18 6 6 18"/>', 2.6),
  };
  window.thcIcones = I;
  const ONGLETS = [["actu", "Aujourd'hui", I.actu], ["evenements", "Événements", I.evt], ["parcours", "Parcours", I.parcours], ["offres", "Offres", I.offres], ["membres", "Membres", I.membres]];
  const SECTEURS = ["Asset management", "Investissement", "Promotion et développement", "Conseil et transaction", "Banque et financement", "Property et facility management", "Études", "Autre"];
  window.thcSecteurs = SECTEURS;

  const etat = { onglet: "actu", role: "membre", nonLus: 0, convOuverte: null, filtreOffre: "Toutes", recherche: "", secteur: "Tous" };
  const demoBandeau = () => (api.demo ? '<div class="demo">Démo : données d\'exemple</div>' : "");

  // ------------------------------------------------------------ CONNEXION
  function ecranConnexion() {
    let email = "";
    $app.innerHTML = `${demoBandeau()}
      <div class="connexion">
        <img class="embleme" src="assets/embleme.png" alt="">
        <div class="marque">The High Club</div>
        <p class="slogan">S'élever ensemble, jamais seul.</p>
        <form id="f1">
          <div class="liste">
            <div class="ligne champ"><input id="email" type="email" autocomplete="email" required placeholder="Adresse e-mail" aria-label="Adresse e-mail"></div>
            <div class="ligne champ"><input id="code" autocomplete="off" autocapitalize="characters" required placeholder="Code membre (THC-XXXX)" aria-label="Code membre"></div>
          </div>
          <div class="erreur" id="err"></div>
          <button class="btn plein" style="margin-top:10px">Continuer</button>
        </form>
        <form id="f2" hidden>
          <p class="groupe-note" id="envoye" style="text-align:center;margin-bottom:14px;font-size:15px"></p>
          <div class="liste"><div class="ligne champ"><input id="otp" class="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="8" required placeholder="000000" aria-label="Code reçu par e-mail"></div></div>
          <div class="erreur" id="err2"></div>
          <button class="btn plein" style="margin-top:10px">Se connecter</button>
          <p style="text-align:center;margin-top:12px"><button type="button" class="lien" id="autre">Utiliser une autre adresse</button></p>
        </form>
        <p class="pied-connexion">Réservé aux membres du club. Pas encore de code ? Contactez le bureau.<br><a href="confidentialite.html">Confidentialité</a></p>
      </div>`;
    const f1 = document.getElementById("f1"), f2 = document.getElementById("f2");
    f1.onsubmit = async (e) => {
      e.preventDefault();
      const b = f1.querySelector("button"); b.disabled = true; document.getElementById("err").textContent = "";
      email = document.getElementById("email").value.trim().toLowerCase();
      const code = document.getElementById("code").value.trim();
      try {
        const ok = await api.verifierCode(email, code);
        if (!ok) throw new Error("Ce code ne correspond pas à cette adresse.");
        if (api.connexionDirecte && (await api.connexionDirecte(email, code))) return demarrer();
        await api.envoyerCode(email);
        f1.hidden = true; f2.hidden = false;
        document.getElementById("envoye").textContent = `Saisissez le code envoyé à ${email}, ou touchez le lien dans l'e-mail.`;
        document.getElementById("otp").focus();
      } catch (er) { document.getElementById("err").textContent = er.message || "Une erreur est survenue. Réessayez."; vibre([30, 40, 30]); }
      b.disabled = false;
    };
    f2.onsubmit = async (e) => {
      e.preventDefault();
      const b = f2.querySelector("button"); b.disabled = true;
      try { await api.validerOtp(email, document.getElementById("otp").value); await demarrer(); }
      catch (er) { document.getElementById("err2").textContent = "Code incorrect ou expiré."; b.disabled = false; vibre([30, 40, 30]); }
    };
    document.getElementById("autre").onclick = () => { f2.hidden = true; f1.hidden = false; };
  }

  // ------------------------------------------------------------ STRUCTURE
  let ecouteDefilement = null;
  function cadre(titre, contenu, opts = {}) {
    const droite = (opts.droite || "") + (opts.retour ? "" : `<button class="nav-btn" id="ouvrir-chat" aria-label="Messages">${I.chat}${etat.nonLus ? `<span class="pastille">${etat.nonLus}</span>` : ""}</button><button class="nav-btn" id="ouvrir-profil" aria-label="Mon profil">${I.profil}</button>`);
    $app.innerHTML = `${demoBandeau()}
      <header class="nav ${opts.compact ? "toujours colle" : ""}"><div class="nav-barre">
        <div class="nav-gauche">${opts.retour ? `<button class="nav-retour" id="retour">${I.retour}${esc(opts.retourTexte || "Retour")}</button>` : ""}</div>
        <div class="nav-titre">${titre}</div>
        <div class="nav-droite">${droite}</div></div></header>
      <main>${opts.compact ? "" : `${opts.surTitre ? `<div class="groupe-titre" style="margin:4px 4px 0">${opts.surTitre}</div>` : ""}<h1 class="grand-titre">${titre}</h1>`}<div id="corps">${contenu}</div></main>
      ${opts.sansOnglets ? "" : `<nav class="onglets">${ONGLETS.map(([k, l, i]) => `<button data-o="${k}" class="${etat.onglet === k ? "actif" : ""}">${i}${l}</button>`).join("")}</nav>`}`;
    $app.querySelectorAll("nav.onglets button").forEach((b) => (b.onclick = () => { if (b.dataset.o === etat.onglet && etat.onglet === "parcours") etat.parcoursOuvert = null; etat.onglet = b.dataset.o; vibre(8); afficher(); }));
    const oc = document.getElementById("ouvrir-chat"); if (oc) oc.onclick = () => { etat.onglet = "messages"; afficher(); };
    const op = document.getElementById("ouvrir-profil"); if (op) op.onclick = () => { etat.onglet = "profil"; afficher(); };
    const r = document.getElementById("retour"); if (r) r.onclick = opts.retour;
    window.scrollTo(0, 0);
    const nav = $app.querySelector(".nav");
    if (ecouteDefilement) window.removeEventListener("scroll", ecouteDefilement);
    if (!opts.compact) { ecouteDefilement = () => nav.classList.toggle("colle", window.scrollY > 36); window.addEventListener("scroll", ecouteDefilement, { passive: true }); }
  }
  window.thcCadre = cadre;

  function feuille(html, init) {
    const v = document.createElement("div"); v.className = "voile";
    v.innerHTML = `<div class="feuille"><div class="poignee"></div>${html}</div>`;
    v.onclick = (e) => { if (e.target === v) v.remove(); };
    document.body.appendChild(v); if (init) init(v.querySelector(".feuille"), () => v.remove());
    return v;
  }
  window.thcFeuille = feuille;

  // Fenêtre de confirmation (remplace confirm/prompt)
  const demander = (texte, { saisie = false, ok = "Confirmer", danger = false } = {}) => new Promise((res) => {
    let rendu = false;
    const v = feuille(`<p style="font-size:17px;margin:4px 4px 16px;text-align:center">${esc(texte)}</p>${saisie ? '<div class="liste" style="margin-bottom:14px"><div class="ligne champ"><textarea id="dm-t" placeholder="Votre message"></textarea></div></div>' : ""}
      <button class="btn plein" id="dm-ok" ${danger ? 'style="background:var(--rouge);color:#fff"' : ""}>${esc(ok)}</button>
      <button class="btn plein gris" id="dm-non" style="margin-top:8px">Annuler</button>`, (el, fermer) => {
      el.querySelector("#dm-ok").onclick = () => { rendu = true; const t = saisie ? el.querySelector("#dm-t").value : true; fermer(); res(t); };
      el.querySelector("#dm-non").onclick = () => { rendu = true; fermer(); res(saisie ? null : false); };
    });
    v.addEventListener("click", (e) => { if (e.target === v && !rendu) res(saisie ? null : false); });
  });
  window.thcDemander = demander;

  const boutonAdmin = () => (etat.role === "admin" ? `<button class="nav-btn" id="ajouter" aria-label="Publier">${I.plus}</button>` : "");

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
  const corps = () => document.getElementById("corps");

  // ------------------------------------------------------------ AUJOURD'HUI
  async function vueActu() {
    const auj = fmtDate(new Date(), { weekday: "long", day: "numeric", month: "long" });
    cadre("Aujourd'hui", '<p class="vide">Chargement…</p>', { droite: boutonAdmin(), surTitre: esc(auj) });
    const [actus, evts] = await Promise.all([api.actus(), api.evenements()]);
    const prochain = evts[0];
    corps().innerHTML = `
      ${prochain ? `<div class="une" id="une">
          <div><div class="sur">Prochain rendez-vous</div><h2>${esc(prochain.titre)}</h2></div>
          <div class="bas"><p>${esc(fmtDate(prochain.debut))} · ${fmtHeure(prochain.debut)}${prochain.lieu ? `<br>${esc(prochain.lieu)}` : ""}</p><span class="btn petit">Voir</span></div></div>` : ""}
      <div class="carte pc-carte" id="vers-parcours" style="cursor:pointer"><div class="icone-pc">🏙️</div>
        <div class="infos" style="flex:1"><div class="meta or" style="font-weight:600">Parcours</div><h3 style="margin:2px 0">La promotion immobilière</h3><div class="meta">Avec Nexity · 5 min par module</div></div>${I.chevron}</div>
      <div class="groupe-titre grand">Les nouvelles du club</div>
      ${actus.length ? actus.map((a) => `<div class="carte">
          <div class="meta">${ilYa(a.publie_le)}</div><h3 style="margin-top:4px">${esc(a.titre)}</h3>
          ${a.texte ? `<p class="texte">${esc(a.texte)}</p>` : ""}
          ${lienSur(a.lien) || etat.role === "admin" ? `<div class="actions">${lienSur(a.lien) ? `<a class="btn petit gris" href="${lienSur(a.lien)}" target="_blank" rel="noopener">En savoir plus</a>` : ""}${etat.role === "admin" ? `<button class="lien rouge" data-suppr="actus:${a.id}">Supprimer</button>` : ""}</div>` : ""}
        </div>`).join("") : '<p class="vide">Rien de neuf pour le moment.</p>'}`;
    const u = document.getElementById("une"); if (u) u.onclick = () => { etat.onglet = "evenements"; afficher(); };
    document.getElementById("vers-parcours").onclick = () => { etat.onglet = "parcours"; etat.parcoursOuvert = "promotion-immobiliere"; afficher(); };
    brancherSuppr(vueActu);
    brancherAjout("actus", vueActu);
  }

  // ------------------------------------------------------------ ÉVÉNEMENTS
  function carteEvt(e) {
    const d = new Date(e.debut);
    return `<div class="carte"><div class="evt">
      <div class="cal"><span>${d.toLocaleDateString("fr-FR", { timeZone: TZ, month: "short" }).replace(".", "")}</span><b>${d.toLocaleDateString("fr-FR", { timeZone: TZ, day: "numeric" })}</b></div>
      <div style="flex:1"><h3>${esc(e.titre)}</h3>
      <div class="meta">${esc(fmtDate(e.debut))}<br>${fmtHeure(e.debut)}${e.fin ? " – " + fmtHeure(e.fin) : ""}${e.lieu ? " · " + esc(e.lieu) : ""}</div>
      ${e.description ? `<p class="texte">${esc(e.description)}</p>` : ""}
      <div class="actions">
        ${lienSur(e.lien) ? `<a class="btn petit" href="${lienSur(e.lien)}" target="_blank" rel="noopener">S'inscrire</a>` : ""}
        <button class="btn petit gris" data-ics="${e.id}">Ajouter au calendrier</button>
        ${etat.role === "admin" ? `<button class="lien rouge" data-suppr="evenements:${e.id}">Supprimer</button>` : ""}
      </div></div></div></div>`;
  }
  async function vueEvenements() {
    cadre("Événements", '<p class="vide">Chargement…</p>', { droite: boutonAdmin() });
    const evts = await api.evenements();
    corps().innerHTML = evts.length ? evts.map(carteEvt).join("") : '<p class="vide"><b>Aucun événement</b>Les prochains rendez-vous du club apparaîtront ici.</p>';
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
      corps().innerHTML = `
        <div class="segment">${types.map((t) => `<button data-t="${esc(t)}" class="${t === etat.filtreOffre ? "actif" : ""}">${esc(t)}</button>`).join("")}</div>
        ${liste.length ? liste.map((o) => `<div class="carte">
            <span class="etiquette">${esc(o.type)}</span>
            <h3>${esc(o.titre)}</h3>
            <div class="meta"><span class="or">${esc(o.entreprise)}</span>${o.lieu ? " · " + esc(o.lieu) : ""} · ${ilYa(o.publie_le)}</div>
            ${o.description ? `<p class="texte">${esc(o.description)}</p>` : ""}
            <div class="actions">
              ${lienSur(o.lien) ? `<a class="btn petit" href="${lienSur(o.lien)}" target="_blank" rel="noopener">Postuler</a>` : ""}
              ${o.contact_id && o.contact_id !== api.moi() ? `<button class="btn petit gris" data-ecrire="${esc(o.contact_id)}">Écrire au contact</button>` : ""}
              ${etat.role === "admin" ? `<button class="lien rouge" data-suppr="offres:${o.id}">Supprimer</button>` : ""}
            </div></div>`).join("") : '<p class="vide"><b>Aucune offre</b>Les offres des partenaires du club apparaîtront ici.</p>'}`;
      document.querySelectorAll("[data-t]").forEach((b) => (b.onclick = () => { etat.filtreOffre = b.dataset.t; vibre(8); rendu(); }));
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
    const secteurs = ["Tous", ...SECTEURS.filter((s) => tous.some((p) => p.secteur === s))];
    const rendu = () => {
      const q = etat.recherche.toLowerCase();
      const liste = tous.map((p, i) => [p, avatars[i]]).filter(([p]) => (etat.secteur === "Tous" || p.secteur === etat.secteur) && (!q || [p.prenom, p.nom, p.titre, p.entreprise, p.ville, p.secteur, ...(p.centres || [])].join(" ").toLowerCase().includes(q)));
      document.getElementById("liste").innerHTML = liste.length ? `<div class="liste">${liste.map(([p, av]) => `<button class="ligne avec-avatar" data-id="${esc(p.id)}">${av}
          <div class="infos"><b>${nomComplet(p)}</b><small>${esc(p.titre || "")}${p.entreprise ? " · " + esc(p.entreprise) : ""}</small></div>${I.chevron}</button>`).join("")}</div>`
        : '<p class="vide">Aucun membre trouvé.</p>';
      document.querySelectorAll(".ligne[data-id]").forEach((c) => (c.onclick = () => ficheMembre(c.dataset.id)));
    };
    corps().innerHTML = `<label class="recherche">${I.loupe}<input id="rech" type="search" placeholder="Nom, entreprise, secteur" value="${esc(etat.recherche)}"></label>
      ${secteurs.length > 2 ? `<div class="segment">${secteurs.map((s) => `<button data-s="${esc(s)}" class="${s === etat.secteur ? "actif" : ""}">${esc(s)}</button>`).join("")}</div>` : ""}
      <div class="groupe-titre">${tous.length + 1} membres</div><div id="liste"></div>`;
    document.getElementById("rech").oninput = (e) => { etat.recherche = e.target.value; rendu(); };
    document.querySelectorAll("[data-s]").forEach((b) => (b.onclick = () => { etat.secteur = b.dataset.s; document.querySelectorAll("[data-s]").forEach((x) => x.classList.toggle("actif", x === b)); vibre(8); rendu(); }));
    rendu();
  }
  async function ficheMembre(id) {
    const p = await api.profil(id); if (!p) return;
    const cv = p.cv ? await api.url("cv", p.cv) : "";
    feuille(`<div class="fiche">${await avatar(p, true)}
        <h2>${nomComplet(p)}</h2>
        <p class="meta" style="margin:4px 0 10px">${esc(p.titre || "")}${p.entreprise ? " · " + esc(p.entreprise) : ""}${p.ville ? " · " + esc(p.ville) : ""}</p>
        <div>${p.secteur ? `<span class="etiquette">${esc(p.secteur)}</span>` : ""}${(p.centres || []).map((c) => `<span class="etiquette">${esc(c)}</span>`).join("")}</div>
        <div class="actions" style="justify-content:center;margin:14px 0 6px">
          <button class="btn petit" id="ecrire">${I.chat} Message</button>
          ${lienSur(p.linkedin) ? `<a class="btn petit gris" href="${lienSur(p.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>` : ""}
          ${cv ? `<a class="btn petit gris" href="${esc(cv)}" target="_blank" rel="noopener">CV</a>` : ""}
        </div>
        ${p.bio ? `<p class="texte" style="text-align:left;margin:14px 4px">${esc(p.bio)}</p>` : ""}
        ${(p.experiences || []).length ? `<div class="groupe-titre xp-ligne">Expérience</div><div class="liste xp-ligne">${p.experiences.map((x) => `<div class="ligne"><div class="infos"><b>${esc(x.poste)}</b><small>${esc(x.entreprise)} · ${esc(x.debut)}${x.fin ? " – " + esc(x.fin) : " – aujourd'hui"}</small></div></div>`).join("")}</div>` : ""}
        ${(p.formations || []).length ? `<div class="groupe-titre xp-ligne">Formation</div><div class="liste xp-ligne">${p.formations.map((x) => `<div class="ligne"><div class="infos"><b>${esc(x.diplome)}</b><small>${esc(x.ecole)}${x.annee ? " · " + esc(x.annee) : ""}</small></div></div>`).join("")}</div>` : ""}
        <div class="actions" style="justify-content:center;margin-top:20px"><button class="lien" id="signaler">Signaler</button><button class="lien rouge" id="bloquer">Bloquer</button></div>
      </div>`, (el, fermer) => {
      el.querySelector("#ecrire").onclick = () => { fermer(); ecrireA(id); };
      el.querySelector("#signaler").onclick = async () => { const r = await demander("Pourquoi signalez-vous ce membre ?", { saisie: true, ok: "Signaler" }); if (r !== null) { await api.signaler(id, null, r); toast("Merci, le bureau va regarder."); fermer(); } };
      el.querySelector("#bloquer").onclick = async () => { if (await demander("Bloquer ce membre ? Il ne pourra plus vous écrire.", { ok: "Bloquer", danger: true })) { await api.bloquer(id); toast("Membre bloqué"); fermer(); } };
    });
  }

  // ------------------------------------------------------------ MESSAGES
  async function ecrireA(id) { const cid = await api.ouvrirConversation(id); etat.convOuverte = cid; etat.onglet = "messages"; afficher(); }
  async function vueMessages() {
    if (etat.convOuverte) return vueConversation(etat.convOuverte);
    cadre("Messages", '<p class="vide">Chargement…</p>', { retour: () => { etat.onglet = "actu"; afficher(); }, retourTexte: "Retour", sansOnglets: true });
    const convs = await api.conversations();
    const avs = await Promise.all(convs.map((c) => avatar(c.autre)));
    corps().innerHTML = convs.length ? `<div class="liste">${convs.map((c, i) => `<button class="ligne avec-avatar" data-c="${c.id}">${avs[i]}
        <div class="infos"><b style="${c.non_lus ? "font-weight:700" : ""}">${nomComplet(c.autre)}</b><small style="${c.non_lus ? "color:var(--texte)" : ""}">${c.dernier ? (c.dernier.auteur === api.moi() ? "Vous : " : "") + esc(c.dernier.texte) : "Nouvelle conversation"}</small></div>
        <div style="text-align:right;flex:none"><div class="meta" style="font-size:13px">${c.dernier ? ilYa(c.dernier.envoye_le) : ""}</div>${c.non_lus ? `<span class="pastille" style="position:static;display:inline-grid;margin-top:4px">${c.non_lus}</span>` : ""}</div></button>`).join("")}</div>`
      : '<p class="vide"><b>Aucune conversation</b>Ouvrez l\'annuaire et écrivez à un membre.</p><p style="text-align:center"><button class="btn petit" id="vers-membres">Voir les membres</button></p>';
    document.querySelectorAll("[data-c]").forEach((d) => (d.onclick = () => { etat.convOuverte = Number(d.dataset.c); vueConversation(etat.convOuverte); }));
    const vm = document.getElementById("vers-membres"); if (vm) vm.onclick = () => { etat.onglet = "membres"; afficher(); };
  }
  async function vueConversation(cid) {
    const convs = await api.conversations();
    const c = convs.find((x) => x.id === cid) || { autre: {} };
    cadre(nomComplet(c.autre), '<div class="fil" id="fil"></div>', { retour: () => { etat.convOuverte = null; vueMessages(); }, retourTexte: "Messages", sansOnglets: true, compact: true });
    const fil = document.getElementById("fil");
    let dernierTemps = 0;
    const bulle = (m) => {
      const t = new Date(m.envoye_le).getTime();
      const sep = t - dernierTemps > 15 * 60e3 ? `<div class="heure">${ilYa(m.envoye_le) === "À l'instant" ? fmtHeure(m.envoye_le) : `${esc(fmtDate(m.envoye_le, { weekday: "short", day: "numeric", month: "short" }))} ${fmtHeure(m.envoye_le)}`}</div>` : "";
      dernierTemps = t;
      return `${sep}<div class="bulle ${m.auteur === api.moi() ? "moi" : "lui"}">${esc(m.texte)}</div>`;
    };
    fil.innerHTML = (await api.messages(cid)).map(bulle).join("") || '<p class="vide">Dites bonjour !</p>';
    const bas = () => window.scrollTo(0, document.body.scrollHeight);
    bas();
    await api.marquerLu(cid); majNonLus();
    const saisie = document.createElement("form"); saisie.className = "saisie";
    saisie.innerHTML = `<textarea id="msg" rows="1" placeholder="Message" maxlength="2000"></textarea><button class="envoyer" aria-label="Envoyer">${I.fleche}</button>`;
    document.body.appendChild(saisie);
    const ta = saisie.querySelector("textarea");
    ta.oninput = () => { ta.style.height = "auto"; ta.style.height = Math.min(120, ta.scrollHeight) + "px"; };
    saisie.onsubmit = async (e) => {
      e.preventDefault(); const t = ta.value.trim(); if (!t) return;
      ta.value = ""; ta.style.height = ""; vibre(10);
      try { await api.envoyer(cid, t); } catch (er) { toast("Message non envoyé"); ta.value = t; }
    };
    ta.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && window.innerWidth > 700) { e.preventDefault(); saisie.requestSubmit(); } };
    etat.surMessage = (m) => {
      if (m.conversation_id !== cid || !document.body.contains(fil)) return false;
      if (fil.querySelector(".vide")) fil.innerHTML = "";
      fil.insertAdjacentHTML("beforeend", bulle(m)); bas();
      if (m.auteur !== api.moi()) { api.marquerLu(cid); vibre(15); }
      return true;
    };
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
    cadre("Profil", '<p class="vide">Chargement…</p>', { retour: () => { etat.onglet = "actu"; afficher(); }, sansOnglets: true, compact: true });
    const p = (await api.profil(api.moi())) || {};
    const xp = p.experiences || [], fo = p.formations || [];
    const champ = (nom, label, val, ph = "", type = "text") => `<div class="ligne champ"><label for="c-${nom}">${label}</label><input id="c-${nom}" name="${nom}" type="${type}" value="${esc(val)}" placeholder="${esc(ph)}"></div>`;
    const ligneXp = (x = {}) => `<div class="liste xp" style="margin-bottom:10px">${["poste:Poste", "entreprise:Entreprise", "debut:Début (année)", "fin:Fin (vide si en poste)"].map((k) => { const [n, l] = k.split(":"); return `<div class="ligne champ"><input data-k="${n}" placeholder="${l}" value="${esc(x[n])}"></div>`; }).join("")}<button type="button" class="ligne rouge suppr-l">Retirer</button></div>`;
    const ligneFo = (x = {}) => `<div class="liste fo" style="margin-bottom:10px">${["diplome:Diplôme", "ecole:École", "annee:Année"].map((k) => { const [n, l] = k.split(":"); return `<div class="ligne champ"><input data-k="${n}" placeholder="${l}" value="${esc(x[n])}"></div>`; }).join("")}<button type="button" class="ligne rouge suppr-l">Retirer</button></div>`;
    corps().innerHTML = `<form id="fp">
      <div class="fiche" style="margin:10px 0 6px">${await avatar(p, true)}<h2>${nomComplet(p)}</h2>
        <label class="lien" style="display:inline-block;margin-top:4px;cursor:pointer">Modifier la photo<input type="file" id="photo" accept="image/*" hidden></label></div>
      <div class="groupe-titre">Identité</div>
      <div class="liste">${champ("prenom", "Prénom", p.prenom)}${champ("nom", "Nom", p.nom)}${champ("titre", "Poste", p.titre, "Analyste investissement")}${champ("entreprise", "Entreprise", p.entreprise, "Entreprise ou école")}${champ("ville", "Ville", p.ville, "Paris")}
        <div class="ligne champ"><label for="c-secteur">Secteur</label><select id="c-secteur" name="secteur" style="color:${p.secteur ? "var(--texte)" : "var(--texte3)"}"><option value="">Choisir</option>${SECTEURS.map((s) => `<option ${p.secteur === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></div></div>
      <div class="groupe-titre">À propos</div>
      <div class="liste"><div class="ligne champ"><textarea name="bio" maxlength="600" placeholder="Quelques mots sur votre parcours et ce qui vous anime">${esc(p.bio)}</textarea></div></div>
      <div class="liste" style="margin-top:12px">${champ("centres", "Intérêts", (p.centres || []).join(", "), "Bureaux, data centers…")}${champ("linkedin", "LinkedIn", p.linkedin, "https://linkedin.com/in/…", "url")}</div>
      <div class="groupe-titre">Expérience</div><div id="xps">${xp.map(ligneXp).join("")}</div>
      <div class="liste"><button type="button" class="ligne or" id="add-xp">Ajouter une expérience</button></div>
      <div class="groupe-titre">Formation</div><div id="fos">${fo.map(ligneFo).join("")}</div>
      <div class="liste"><button type="button" class="ligne or" id="add-fo">Ajouter une formation</button></div>
      <div class="groupe-titre">CV</div>
      <div class="liste"><label class="ligne cliquable" style="cursor:pointer"><div class="infos"><b>${p.cv ? "Remplacer mon CV" : "Ajouter mon CV"}</b><small>PDF, 5 Mo maximum, visible des seuls membres</small></div>${I.chevron}<input type="file" id="cv" accept="application/pdf" hidden></label></div>
      <div class="liste" style="margin-top:22px"><div class="ligne"><div class="infos"><b>Visible dans l'annuaire</b></div><input type="checkbox" class="interrupteur" name="visible" ${p.visible !== false ? "checked" : ""} aria-label="Visible dans l'annuaire"></div></div>
      <p class="groupe-note">Vos coordonnées ne sont jamais affichées : les membres vous écrivent par la messagerie de l'appli.</p>
      <button class="btn plein" style="margin-top:22px">Enregistrer</button>
      <div class="liste" style="margin-top:28px">
        <a class="ligne cliquable" href="confidentialite.html" style="color:var(--texte)"><div class="infos"><b>Confidentialité</b></div>${I.chevron}</a>
        <button type="button" class="ligne or" id="deco">Se déconnecter</button>
        <button type="button" class="ligne rouge" id="supprimer" style="justify-content:flex-start">Supprimer mon compte</button>
      </div>
    </form>`;
    const brancherRetirer = () => document.querySelectorAll(".suppr-l").forEach((b) => (b.onclick = () => b.parentElement.remove()));
    document.getElementById("add-xp").onclick = () => { document.getElementById("xps").insertAdjacentHTML("beforeend", ligneXp()); brancherRetirer(); };
    document.getElementById("add-fo").onclick = () => { document.getElementById("fos").insertAdjacentHTML("beforeend", ligneFo()); brancherRetirer(); };
    brancherRetirer();
    document.getElementById("c-secteur").onchange = (e) => (e.target.style.color = e.target.value ? "var(--texte)" : "var(--texte3)");
    const lire = (sel) => [...document.querySelectorAll(sel)].map((c) => Object.fromEntries([...c.querySelectorAll("[data-k]")].map((i) => [i.dataset.k, i.value.trim()]))).filter((o) => Object.values(o).some(Boolean));
    document.getElementById("photo").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 2e6) return toast("Photo trop lourde (2 Mo max)"); await api.sauverProfil({ photo: await api.deposer("photos", f) }); toast("Photo mise à jour"); vueProfil(); };
    document.getElementById("cv").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 5e6) return toast("CV trop lourd (5 Mo max)"); await api.sauverProfil({ cv: await api.deposer("cv", f) }); toast("CV en ligne"); vueProfil(); };
    document.getElementById("deco").onclick = async () => { await api.deconnexion(); ecranConnexion(); };
    document.getElementById("supprimer").onclick = async () => {
      if (!(await demander("Supprimer votre compte ? Votre profil, vos messages, votre CV et votre progression seront effacés. Cette action est définitive.", { ok: "Supprimer mon compte", danger: true }))) return;
      try { await api.supprimerCompte(); toast("Compte supprimé"); ecranConnexion(); } catch (er) { toast("Erreur, réessayez"); }
    };
    document.getElementById("fp").onsubmit = async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const li = String(fd.get("linkedin") || "").trim();
      try {
        await api.sauverProfil({
          prenom: fd.get("prenom").trim(), nom: fd.get("nom").trim(), titre: fd.get("titre").trim(), entreprise: fd.get("entreprise").trim(),
          ville: fd.get("ville").trim(), bio: fd.get("bio").trim(), linkedin: /^https?:\/\//i.test(li) ? li : "", secteur: fd.get("secteur") || null,
          centres: String(fd.get("centres")).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 8),
          experiences: lire("#xps .xp"), formations: lire("#fos .fo"), visible: fd.get("visible") === "on",
        });
        toast("Profil enregistré"); vibre(10);
      } catch (er) { toast("Erreur, réessayez"); }
    };
  }

  // ------------------------------------------------------------ ADMIN
  function brancherSuppr(apres) {
    document.querySelectorAll("[data-suppr]").forEach((b) => (b.onclick = async (ev) => {
      ev.stopPropagation();
      const [t, id] = b.dataset.suppr.split(":"); if (!(await demander("Supprimer cette publication ?", { ok: "Supprimer", danger: true }))) return;
      await api.supprimer(t, Number(id)); toast("Supprimé"); apres();
    }));
  }
  function brancherAjout(table, apres) {
    const b = document.getElementById("ajouter"); if (!b) return;
    const l = (n, ph, type = "text", req = false) => `<div class="ligne champ"><input name="${n}" type="${type}" placeholder="${ph}" ${req ? "required" : ""}></div>`;
    const champs = {
      actus: `<h2>Nouvelle actu</h2><div class="liste">${l("titre", "Titre", "text", true)}<div class="ligne champ"><textarea name="texte" placeholder="Texte"></textarea></div>${l("lien", "Lien (facultatif)", "url")}</div>`,
      evenements: `<h2>Nouvel événement</h2><div class="liste">${l("titre", "Titre", "text", true)}<div class="ligne champ"><label>Début</label><input name="debut" type="datetime-local" required></div><div class="ligne champ"><label>Fin</label><input name="fin" type="datetime-local"></div>${l("lieu", "Lieu")}<div class="ligne champ"><textarea name="description" placeholder="Description"></textarea></div>${l("lien", "Lien d'inscription", "url")}</div>`,
      offres: `<h2>Nouvelle offre</h2><div class="liste">${l("titre", "Intitulé du poste", "text", true)}${l("entreprise", "Entreprise", "text", true)}<div class="ligne champ"><label>Type</label><select name="type">${["CDI", "CDD", "Stage", "Alternance", "VIE", "Freelance"].map((t) => `<option>${t}</option>`).join("")}</select></div>${l("lieu", "Lieu")}<div class="ligne champ"><textarea name="description" placeholder="Description"></textarea></div>${l("lien", "Lien pour postuler", "url")}</div>`,
    }[table];
    b.onclick = () => feuille(`<form id="fa">${champs}<button class="btn plein" style="margin-top:18px">Publier</button></form>`, (el, fermer) => {
      el.querySelector("#fa").onsubmit = async (e) => {
        e.preventDefault(); const o = Object.fromEntries([...new FormData(e.target)].filter(([, v]) => String(v).trim()));
        if (o.debut) o.debut = new Date(o.debut).toISOString(); if (o.fin) o.fin = new Date(o.fin).toISOString();
        try { await api.publier(table, o); fermer(); toast("Publié"); apres(); } catch (er) { toast("Erreur : " + (er.message || "")); }
      };
    });
  }

  // ------------------------------------------------------------ DÉMARRAGE
  async function demarrer() {
    try { etat.role = (await api.role()) || "membre"; } catch (e) { etat.role = "membre"; }
    api.ecouterMessages((m) => { if (!(etat.surMessage && etat.surMessage(m))) majNonLus(); });
    await majNonLus();
    afficher();
  }
  (async () => {
    if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
    let s = null; try { s = await api.session(); } catch (e) {}
    s ? demarrer() : ecranConnexion();
  })();
})();
