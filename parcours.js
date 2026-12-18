// Parcours façon Duolingo : 2 niveaux (Fondamentaux, Expert), modules adaptés au métier,
// XP, niveaux, badges, série de jours et classement. Contenu : parcours/*.json.
(function () {
  const api = window.THC;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const melanger = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const vibre = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const xpTotal = (prog) => Object.values(prog).reduce((a, b) => a + b, 0);
  const niveau = (P, xp) => {
    let n = P.niveaux[0], suivant = null;
    P.niveaux.forEach((x, i) => { if (xp >= x.xp) { n = x; suivant = P.niveaux[i + 1] || null; } });
    return { nom: n.nom, depuis: n.xp, vers: suivant ? suivant.xp : null, suivantNom: suivant ? suivant.nom : "" };
  };
  const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const serie = {
    lire() { const s = lsGet("thc-serie", { n: 0, j: "" }); const hier = new Date(Date.now() - 864e5).toDateString(); return s.j === new Date().toDateString() || s.j === hier ? s.n : 0; },
    jouer() { const s = lsGet("thc-serie", { n: 0, j: "" }); const auj = new Date().toDateString(), hier = new Date(Date.now() - 864e5).toDateString(); if (s.j === auj) return s.n; s.n = s.j === hier ? s.n + 1 : 1; s.j = auj; lsSet("thc-serie", s); return s.n; },
  };
  // Secteur du profil -> métier du parcours
  const DU_SECTEUR = { "Asset management": "asset", "Investissement": "invest", "Promotion et développement": "promo", "Conseil et transaction": "conseil", "Banque et financement": "financement", "Property et facility management": "gestion" };
  async function prefs(P) {
    let p = lsGet("thc-pc-prefs-" + P.slug, null);
    if (!p) { const moi = await api.profil(api.moi()).catch(() => null); p = { metier: DU_SECTEUR[moi?.secteur] || null, piste: "fondamentaux", nouveau: true }; }
    return p;
  }
  // Chemin personnalisé : modules du niveau + module(s) du métier en 3e position
  function chemin(P, pr) {
    const base = P.modules.filter((m) => m.piste === pr.piste);
    const metier = P.modules.filter((m) => m.piste === "toutes" && (m.metiers || []).includes(pr.metier));
    const c = base.slice(); c.splice(Math.min(2, c.length), 0, ...metier);
    return c;
  }

  // --------------------------------------------------------------- Choix du métier et du niveau
  function choisir(P, pr, apres) {
    const v = window.thcFeuille(`<h2>Votre parcours</h2>
      <p class="groupe-note" style="margin:-6px 4px 6px">Nous adaptons les modules à votre métier et à votre niveau.</p>
      <div class="groupe-titre">Niveau</div>
      <div class="segment">${P.pistes.map((x) => `<button type="button" data-piste="${x.id}" class="${pr.piste === x.id ? "actif" : ""}">${esc(x.nom)}</button>`).join("")}</div>
      <p class="groupe-note" id="pc-desc" style="margin:-6px 4px 0">${esc(P.pistes.find((x) => x.id === pr.piste).description)}</p>
      <div class="groupe-titre">Votre métier</div>
      <div class="liste">${P.metiers.map((m) => `<button type="button" class="ligne" data-metier="${m.id}"><div class="infos"><b>${esc(m.nom)}</b></div><span class="ck">${pr.metier === m.id ? window.thcIcones.coche : ""}</span></button>`).join("")}</div>
      <button class="btn plein" id="pc-ok" style="margin-top:20px">C'est parti</button>`, (el, fermer) => {
      const choix = { metier: pr.metier || "autre", piste: pr.piste };
      el.querySelectorAll("[data-piste]").forEach((b) => (b.onclick = () => { choix.piste = b.dataset.piste; el.querySelectorAll("[data-piste]").forEach((x) => x.classList.toggle("actif", x === b)); el.querySelector("#pc-desc").textContent = P.pistes.find((x) => x.id === choix.piste).description; vibre(8); }));
      el.querySelectorAll("[data-metier]").forEach((b) => (b.onclick = () => { choix.metier = b.dataset.metier; el.querySelectorAll(".ck").forEach((x) => (x.innerHTML = "")); b.querySelector(".ck").innerHTML = window.thcIcones.coche; vibre(8); }));
      if (!pr.metier) { const b = el.querySelector('[data-metier="autre"] .ck'); if (b) b.innerHTML = window.thcIcones.coche; }
      el.querySelector("#pc-ok").onclick = () => { lsSet("thc-pc-prefs-" + P.slug, { metier: choix.metier, piste: choix.piste }); fermer(); apres(); };
    });
    return v;
  }

  // --------------------------------------------------------------- Liste des parcours
  window.vueParcours = async function (ctx) {
    ctx.cadre("Parcours", '<p class="vide">Chargement…</p>');
    const liste = await api.parcoursListe();
    const progs = await Promise.all(liste.map((P) => api.progression(P.slug)));
    const s = serie.lire();
    document.getElementById("corps").innerHTML = `
      <p class="sous-titre-page">Apprenez le métier avec les partenaires du club, cinq minutes à la fois.</p>
      ${s ? `<div class="carte" style="display:flex;align-items:center;gap:12px"><span style="font-size:30px">🔥</span><div><b>${s} jour${s > 1 ? "s" : ""} d'affilée</b><div class="meta">Revenez demain pour garder votre série.</div></div></div>` : ""}
      ${liste.map((P, i) => {
        const faits = P.modules.filter((m) => progs[i][m.id] !== undefined).length;
        return `<div class="carte pc-carte" data-p="${esc(P.slug)}" style="cursor:pointer">
          <div class="icone-pc">${esc(P.badge_final.emoji)}</div>
          <div style="flex:1"><div class="meta or" style="font-weight:600">${esc(P.guide.phrase)}</div><h3 style="margin:2px 0">${esc(P.titre)}</h3><div class="meta">${esc(P.sous_titre)}</div>
          <div class="pc-barre" style="margin:10px 0 6px"><span style="width:${Math.round((faits / P.modules.length) * 100)}%"></span></div>
          <div class="meta">${faits} sur ${P.modules.length} modules · ${xpTotal(progs[i])} XP</div></div></div>`;
      }).join("")}
      <p class="groupe-note" style="text-align:center;margin-top:18px">D'autres parcours arrivent avec nos partenaires.</p>`;
    document.querySelectorAll("[data-p]").forEach((c) => (c.onclick = () => { ctx.etat.parcoursOuvert = c.dataset.p; window.pageParcours(ctx, c.dataset.p); }));
  };

  // --------------------------------------------------------------- Page d'un parcours
  window.pageParcours = async function (ctx, slug) {
    const P = await api.parcoursContenu(slug);
    ctx.cadre(esc(P.titre), '<p class="vide">Chargement…</p>', { retour: () => { ctx.etat.parcoursOuvert = null; window.vueParcours(ctx); }, retourTexte: "Parcours", surTitre: esc(P.guide.phrase) });
    const [prog, classement, pr] = await Promise.all([api.progression(slug), api.classement(slug).catch(() => []), prefs(P)]);
    if (pr.nouveau) return choisir(P, pr, () => window.pageParcours(ctx, slug));
    const xp = xpTotal(prog), nv = niveau(P, xp), s = serie.lire();
    const mods = chemin(P, pr);
    const premierNonFait = mods.findIndex((m) => prog[m.id] === undefined);
    const fini = premierNonFait === -1;
    const badges = P.modules.filter((m) => prog[m.id] !== undefined).length;
    const metierNom = (P.metiers.find((m) => m.id === pr.metier) || {}).nom || "Tous métiers";
    const bonus = P.modules.filter((m) => m.piste === "toutes" && !(m.metiers || []).includes(pr.metier));
    const etape = (m, i, verrouillable) => {
      const fait = prog[m.id] !== undefined, actuel = verrouillable && i === premierNonFait, verrou = verrouillable && !fait && !actuel;
      const pourVous = m.piste === "toutes" && (m.metiers || []).includes(pr.metier);
      return `<div class="pc-etape">
        <button class="pc-rond ${fait ? "fait" : ""} ${actuel ? "actuel" : ""}" data-m="${esc(m.id)}" ${verrou ? "disabled" : ""} aria-label="${esc(m.titre)}">${verrou ? "🔒" : esc(m.emoji)}</button>
        <div class="infos"><b>${esc(m.titre)}${pourVous ? '<span class="pc-pour-vous">Pour vous</span>' : ""}</b>
        <small>${fait ? `<span class="or">Badge ${esc(m.badge)}</span> · ${prog[m.id]} XP` : `${m.duree || 4} min · ${m.etapes.length} étapes`}</small></div></div>`;
    };
    document.getElementById("corps").innerHTML = `
      <div class="pc-entete">
        <div class="pc-anneaux"><div><span>XP</span><b>${xp}</b></div><div><span>Série</span><b>🔥 ${s}</b></div><div><span>Badges</span><b>${badges}</b></div></div>
        <div class="pc-niveau"><div class="ligne-niv"><b>${esc(nv.nom)}</b><span>${nv.vers ? `${nv.vers - xp} XP avant ${esc(nv.suivantNom)}` : "Niveau maximum"}</span></div>
        <div class="pc-barre"><span style="width:${nv.vers ? Math.min(100, Math.round(((xp - nv.depuis) / (nv.vers - nv.depuis)) * 100)) : 100}%"></span></div></div>
      </div>
      <div class="liste"><button class="ligne" id="pc-modifier"><div class="infos"><b>${esc(P.pistes.find((x) => x.id === pr.piste).nom)} · ${esc(metierNom)}</b><small>Modifier mon niveau ou mon métier</small></div>${window.thcIcones.chevron}</button></div>
      <div class="segment" style="margin-top:14px">${P.pistes.map((x) => `<button data-piste="${x.id}" class="${pr.piste === x.id ? "actif" : ""}">${esc(x.nom)}</button>`).join("")}</div>
      <div class="pc-chemin">
        ${mods.map((m, i) => (i ? '<div class="pc-trait"></div>' : "") + etape(m, i, true)).join("")}
        <div class="pc-trait"></div>
        <div class="pc-etape"><div class="pc-rond ${fini ? "fait" : ""}">${fini ? esc(P.badge_final.emoji) : "🏆"}</div>
          <div class="infos"><b>${fini ? esc(P.badge_final.nom) : "Badge final"}</b><small>${fini ? "Niveau " + esc(P.pistes.find((x) => x.id === pr.piste).nom) + " terminé" : "Terminez tous les modules du niveau"}</small></div></div>
      </div>
      ${bonus.length ? `<div class="groupe-titre">Les autres métiers</div><div class="pc-chemin" style="padding-top:4px">${bonus.map((m, i) => (i ? '<div class="pc-trait"></div>' : "") + etape(m, i, false)).join("")}</div>` : ""}
      ${classement.length ? `<div class="groupe-titre">Classement des membres</div><div class="liste">${classement.slice(0, 10).map((c, i) => `
        <div class="ligne pc-classe ${c.id === api.moi() ? "moi" : ""}"><span class="rang">${i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span><div class="infos"><b>${esc(c.nom)}</b></div><span class="meta">${c.xp} XP</span></div>`).join("")}</div>` : ""}`;
    document.getElementById("pc-modifier").onclick = () => choisir(P, pr, () => window.pageParcours(ctx, slug));
    document.querySelectorAll("[data-piste]").forEach((b) => (b.onclick = () => { lsSet("thc-pc-prefs-" + slug, { metier: pr.metier, piste: b.dataset.piste }); vibre(8); window.pageParcours(ctx, slug); }));
    document.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => lecon(ctx, P, P.modules.find((m) => m.id === b.dataset.m))));
  };

  // --------------------------------------------------------------- Une leçon
  function lecon(ctx, P, M) {
    const file = M.etapes.filter((e) => e.type !== "extrait" || e.youtube).map((e) => ({ e, reprise: false }));
    const total = file.length;
    let faites = 0, gagne = 0, erreurs = 0;
    const v = document.createElement("div"); v.className = "pc-lecon";
    v.innerHTML = `<div class="pc-haut"><button class="fermer" id="pc-quitter" aria-label="Quitter">${window.thcIcones.fermer}</button>
      <div class="pc-barre"><span id="pc-pb"></span></div><span id="pc-xp" class="pc-xp">0 XP</span></div>
      <div class="pc-corps" id="pc-corps"></div><div class="pc-pied" id="pc-pied"></div>`;
    document.body.appendChild(v); document.body.style.overflow = "hidden";
    const fermer = () => { v.remove(); document.body.style.overflow = ""; };
    v.querySelector("#pc-quitter").onclick = async () => { if (faites === 0 || (await window.thcDemander("Quitter la leçon ? Votre progression dans ce module sera perdue.", { ok: "Quitter", danger: true }))) fermer(); };
    const corps = v.querySelector("#pc-corps"), pied = v.querySelector("#pc-pied");
    const maj = () => { v.querySelector("#pc-pb").style.width = Math.round((faites / total) * 100) + "%"; v.querySelector("#pc-xp").textContent = gagne + " XP"; };
    const bouton = (texte, actif, f) => { pied.className = "pc-pied"; pied.innerHTML = `<button class="btn plein" ${actif ? "" : "disabled"}>${texte}</button>`; pied.querySelector("button").onclick = f; return pied.querySelector("button"); };
    const resultat = (ok, item, bonne, explication, points) => {
      if (ok) { faites++; if (!item.reprise) gagne += points; } else { erreurs++; file.push({ e: item.e, reprise: true }); }
      maj(); vibre(ok ? 15 : [30, 40, 30]);
      pied.className = "pc-pied " + (ok ? "bon" : "faux");
      pied.innerHTML = `<div class="pc-retour"><b>${ok ? (item.reprise ? "C'est ça" : ["Excellent", "Bravo", "Parfait", "Exactement"][Math.floor(Math.random() * 4)]) : "Pas tout à fait"}</b>
        ${!ok && bonne ? `<span><strong>Réponse :</strong> ${esc(bonne)}</span>` : ""}${explication ? `<span>${esc(explication)}</span>` : ""}</div>
        <button class="btn plein">${ok ? "Continuer" : "Compris"}</button>`;
      pied.querySelector("button").onclick = suivant;
    };

    function suivant() {
      const item = file.shift();
      if (!item) return fin();
      const e = item.e;
      corps.scrollTop = 0;
      corps.innerHTML = item.reprise ? '<p class="pc-reprise">Deuxième chance</p>' : "";
      if (e.type === "lecon") {
        corps.insertAdjacentHTML("beforeend", `<div class="pc-type">À retenir</div><p class="pc-texte">${esc(e.texte)}</p>`);
        bouton("Continuer", true, () => { faites++; maj(); suivant(); });
      } else if (e.type === "extrait") {
        const id = (String(e.youtube).match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/) || [])[1] || e.youtube;
        corps.insertAdjacentHTML("beforeend", `<div class="pc-type">Vidéo</div><h2>${esc(e.titre)}</h2>
          <div class="pc-video"><iframe src="https://www.youtube-nocookie.com/embed/${esc(id)}?start=${Number(e.debut) || 0}${e.fin ? "&end=" + Number(e.fin) : ""}" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`);
        bouton("Continuer", true, () => { faites++; maj(); suivant(); });
      } else if (e.type === "qcm" || e.type === "vf") {
        const choix = e.type === "vf" ? [{ t: "Vrai", ok: e.vrai === true }, { t: "Faux", ok: e.vrai === false }] : melanger(e.choix.map((t, i) => ({ t, ok: i === e.bonne })));
        corps.insertAdjacentHTML("beforeend", `<div class="pc-type">${e.type === "vf" ? "Vrai ou faux" : "Question"}</div><h2>${esc(e.question || e.affirmation)}</h2>
          <div class="pc-choix ${e.type === "vf" ? "deux" : ""}">${choix.map((c, i) => `<button data-i="${i}">${esc(c.t)}</button>`).join("")}</div>`);
        let pris = null;
        const valider = bouton("Valider", false, () => {
          corps.querySelectorAll(".pc-choix button").forEach((b, i) => { b.disabled = true; if (choix[i].ok) b.classList.add("bon"); else if (i === pris) b.classList.add("faux"); });
          resultat(choix[pris].ok, item, choix.find((c) => c.ok).t, e.explication, 10);
        });
        corps.querySelectorAll(".pc-choix button").forEach((b) => (b.onclick = () => { corps.querySelectorAll(".pc-choix button").forEach((x) => x.classList.remove("choisi")); b.classList.add("choisi"); pris = Number(b.dataset.i); valider.disabled = false; vibre(6); }));
      } else if (e.type === "paires") {
        const gauche = melanger(e.paires.map((p, i) => ({ t: p[0], i }))), droite = melanger(e.paires.map((p, i) => ({ t: p[1], i })));
        corps.insertAdjacentHTML("beforeend", `<div class="pc-type">Associer</div><h2>${esc(e.consigne)}</h2>
          <div class="pc-paires"><div>${gauche.map((x) => `<button data-g="${x.i}">${esc(x.t)}</button>`).join("")}</div><div>${droite.map((x) => `<button data-d="${x.i}">${esc(x.t)}</button>`).join("")}</div></div>`);
        pied.className = "pc-pied"; pied.innerHTML = '<p class="meta" style="text-align:center;margin:6px 0">Touchez un élément à gauche, puis son correspondant à droite.</p>';
        let sel = null, trouvees = 0, rates = 0;
        corps.querySelectorAll("[data-g]").forEach((b) => (b.onclick = () => { corps.querySelectorAll("[data-g]").forEach((x) => x.classList.remove("choisi")); b.classList.add("choisi"); sel = b; vibre(6); }));
        corps.querySelectorAll("[data-d]").forEach((b) => (b.onclick = () => {
          if (!sel) return;
          if (sel.dataset.g === b.dataset.d) {
            [sel, b].forEach((x) => { x.classList.remove("choisi"); x.classList.add("bon"); x.disabled = true; }); sel = null; trouvees++; vibre(12);
            if (trouvees === e.paires.length) {
              faites++; if (!item.reprise) gagne += rates ? 5 : 10; maj();
              pied.className = "pc-pied bon";
              pied.innerHTML = `<div class="pc-retour"><b>${rates ? "Toutes les paires trouvées" : "Sans faute"}</b>${e.explication ? `<span>${esc(e.explication)}</span>` : ""}</div><button class="btn plein">Continuer</button>`;
              pied.querySelector("button").onclick = suivant;
            }
          } else { rates++; erreurs++; b.classList.add("faux"); setTimeout(() => b.classList.remove("faux"), 450); vibre([30, 40, 30]); }
        }));
      } else if (e.type === "ordre") {
        const melange = melanger(e.elements.map((t, i) => ({ t, i })));
        let choisis = [];
        corps.insertAdjacentHTML("beforeend", `<div class="pc-type">Remettre dans l'ordre</div><h2>${esc(e.consigne)}</h2>
          <div class="pc-ordre pc-ordre-reponse" id="pc-rep"></div><div class="pc-ordre pc-ordre-choix" id="pc-dispo"></div>`);
        const valider = bouton("Valider", false, () => {
          corps.querySelectorAll("button").forEach((b) => (b.disabled = true));
          const ok = choisis.every((x, k) => x.i === k);
          resultat(ok, item, ok ? "" : e.elements.map((t, k) => `${k + 1}. ${t}`).join(" · "), e.explication, 20);
        });
        const rendre = () => {
          corps.querySelector("#pc-rep").innerHTML = choisis.map((x, k) => `<button data-r="${k}">${esc(x.t)}</button>`).join("") || '<div class="indice">Touchez les étapes dans l\'ordre</div>';
          corps.querySelector("#pc-dispo").innerHTML = melange.filter((x) => !choisis.includes(x)).map((x) => `<button data-o="${x.i}">${esc(x.t)}</button>`).join("");
          corps.querySelectorAll("[data-o]").forEach((b) => (b.onclick = () => { choisis.push(melange.find((x) => String(x.i) === b.dataset.o)); vibre(6); rendre(); }));
          corps.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => { choisis.splice(Number(b.dataset.r), 1); rendre(); }));
          valider.disabled = choisis.length !== e.elements.length;
        };
        rendre();
      } else { faites++; suivant(); }
    }

    async function fin() {
      const bonus = erreurs === 0 ? 10 : 0;
      const xp = gagne + bonus;
      const s = serie.jouer();
      vibre([20, 60, 20]);
      corps.innerHTML = `<div class="pc-fin"><div class="pc-fin-emoji">${esc(M.emoji)}</div>
        <div class="pc-type" style="margin-top:14px">Module terminé</div><h2>${esc(M.titre)}</h2>
        <div class="pc-anneaux"><div><span>XP gagnés</span><b class="or">${xp}</b></div><div><span>Série</span><b>🔥 ${s}</b></div><div><span>Badge</span><b style="font-size:15px;margin-top:6px">${esc(M.badge)}</b></div></div>
        ${bonus ? '<p class="or" style="margin-top:16px;font-weight:600">+10 XP de bonus pour un sans-faute</p>' : ""}</div>`;
      pied.className = "pc-pied"; pied.innerHTML = '<button class="btn plein">Continuer</button>';
      try { await api.sauverModule(P.slug, M.id, xp); } catch (er) { /* hors ligne */ }
      pied.querySelector("button").onclick = () => { fermer(); window.pageParcours(ctx, P.slug); };
    }
    maj(); suivant();
  }
})();
