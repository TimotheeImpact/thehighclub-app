// Parcours thématiques façon Duolingo : modules, XP, niveaux, badges, série de jours, classement.
// Même format de contenu que les parcours d'Impact ESTP (lecon, extrait, qcm, vf, paires, ordre).
(function () {
  const api = window.THC;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const melanger = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const xpTotal = (prog) => Object.values(prog).reduce((a, b) => a + b, 0);
  const niveau = (P, xp) => {
    let n = P.niveaux[0], suivant = null;
    P.niveaux.forEach((x, i) => { if (xp >= x.xp) { n = x; suivant = P.niveaux[i + 1] || null; } });
    return { nom: n.nom, depuis: n.xp, vers: suivant ? suivant.xp : null, suivantNom: suivant ? suivant.nom : "" };
  };
  // Série : nombre de jours d'affilée avec au moins un module terminé (gardée sur le téléphone)
  const serie = {
    lire() { const s = JSON.parse(localStorage.getItem("thc-serie") || '{"n":0,"j":""}'); const hier = new Date(Date.now() - 864e5).toDateString(); return s.j === new Date().toDateString() || s.j === hier ? s.n : 0; },
    jouer() {
      const s = JSON.parse(localStorage.getItem("thc-serie") || '{"n":0,"j":""}'); const auj = new Date().toDateString(); const hier = new Date(Date.now() - 864e5).toDateString();
      if (s.j === auj) return s.n; s.n = s.j === hier ? s.n + 1 : 1; s.j = auj; localStorage.setItem("thc-serie", JSON.stringify(s)); return s.n;
    },
  };

  // --------------------------------------------------------------- Liste
  window.vueParcours = async function (ctx) {
    ctx.cadre("Parcours", '<p class="vide">Chargement…</p>');
    const liste = await api.parcoursListe();
    const progs = await Promise.all(liste.map((P) => api.progression(P.slug)));
    document.getElementById("contenu").innerHTML = `
      <p class="sur-titre" style="margin:6px 0 16px">Apprenez le secteur avec nos partenaires, 5 minutes à la fois</p>
      ${liste.map((P, i) => {
        const faits = P.modules.filter((m) => progs[i][m.id] !== undefined).length;
        return `<div class="carte pc-carte" data-p="${esc(P.slug)}">
          <div class="pc-carte-emoji">${esc(P.badge_final.emoji)}</div>
          <div style="flex:1"><div class="meta or">${esc(P.guide.phrase)}</div><h3>${esc(P.titre)}</h3><div class="meta">${esc(P.sous_titre)}</div>
          <div class="pc-barre"><span style="width:${Math.round((faits / P.modules.length) * 100)}%"></span></div>
          <div class="meta">${faits} / ${P.modules.length} modules · ⚡ ${xpTotal(progs[i])} XP</div></div></div>`;
      }).join("")}
      <p class="meta" style="text-align:center;margin-top:20px">De nouveaux parcours arrivent avec nos partenaires.</p>`;
    document.querySelectorAll("[data-p]").forEach((c) => (c.onclick = () => { ctx.etat.parcoursOuvert = c.dataset.p; window.pageParcours(ctx, c.dataset.p); }));
  };

  // --------------------------------------------------------------- Chemin des modules
  window.pageParcours = async function (ctx, slug) {
    const P = await api.parcoursContenu(slug);
    ctx.cadre(esc(P.titre), '<p class="vide">Chargement…</p>', { retour: () => { ctx.etat.parcoursOuvert = null; window.vueParcours(ctx); } });
    const [prog, classement] = await Promise.all([api.progression(slug), api.classement(slug).catch(() => [])]);
    const xp = xpTotal(prog), nv = niveau(P, xp), s = serie.lire();
    const premierNonFait = P.modules.findIndex((m) => prog[m.id] === undefined);
    const tousFaits = premierNonFait === -1;
    const badges = P.modules.filter((m) => prog[m.id] !== undefined);
    document.getElementById("contenu").innerHTML = `
      <p class="sur-titre or" style="margin-bottom:14px">${esc(P.guide.phrase)}</p>
      <div class="pc-stats">
        <div><b>⚡ ${xp}</b><span>XP</span></div>
        <div><b>🔥 ${s}</b><span>${s > 1 ? "jours" : "jour"}</span></div>
        <div><b>🏅 ${badges.length}</b><span>badges</span></div>
      </div>
      <div class="carte"><div class="meta">Niveau</div><h3>${esc(nv.nom)}</h3>
        <div class="pc-barre"><span style="width:${nv.vers ? Math.min(100, Math.round(((xp - nv.depuis) / (nv.vers - nv.depuis)) * 100)) : 100}%"></span></div>
        <div class="meta">${nv.vers ? `${nv.vers - xp} XP avant ${esc(nv.suivantNom)}` : "Niveau maximum atteint"}</div></div>
      <div class="pc-chemin">
        ${P.modules.map((m, i) => {
          const fait = prog[m.id] !== undefined, actuel = i === premierNonFait, verrou = !fait && !actuel;
          return `<div class="pc-etape" style="margin-left:${[50, 72, 50, 28][i % 4]}%">
            ${actuel ? `<span class="pc-bulle">${i === 0 ? "Commencer" : "Suivant"}</span>` : ""}
            <button class="pc-rond ${fait ? "fait" : ""} ${actuel ? "actuel" : ""}" data-m="${i}" ${verrou ? "disabled" : ""}>${verrou ? "🔒" : esc(m.emoji)}</button>
            <div class="pc-nom">${esc(m.titre)}${fait ? `<br><span class="or">${esc(m.badge)}</span>` : ""}</div></div>`;
        }).join("")}
        <div class="pc-etape" style="margin-left:50%"><div class="pc-rond final ${tousFaits ? "fait" : ""}">${tousFaits ? esc(P.badge_final.emoji) : "🏆"}</div>
          <div class="pc-nom">${tousFaits ? `Badge obtenu : <span class="or">${esc(P.badge_final.nom)}</span>` : esc(P.badge_final.nom)}</div></div>
      </div>
      ${classement.length ? `<div class="titre-section">Classement des membres</div><div class="carte">${classement.slice(0, 10).map((c, i) => `
        <div class="pc-classe ${c.id === api.moi() ? "moi" : ""}"><span>${i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span><b>${esc(c.nom)}</b><span class="or">⚡ ${c.xp}</span></div>`).join("")}</div>` : ""}`;
    document.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => lecon(ctx, P, P.modules[Number(b.dataset.m)], prog)));
  };

  // --------------------------------------------------------------- Une leçon
  function lecon(ctx, P, M, prog) {
    const file = M.etapes.filter((e) => e.type !== "extrait" || e.youtube).map((e) => ({ e, reprise: false }));
    const total = file.length;
    let faites = 0, gagne = 0, erreurs = 0;
    const v = document.createElement("div"); v.className = "pc-lecon";
    v.innerHTML = `<div class="pc-haut"><button class="icone" id="pc-quitter" aria-label="Quitter">${'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg>'}</button>
      <div class="pc-barre grande"><span id="pc-pb"></span></div><b id="pc-xp" class="or">⚡ 0</b></div>
      <div class="pc-corps" id="pc-corps"></div><div class="pc-pied" id="pc-pied"></div>`;
    document.body.appendChild(v); document.body.style.overflow = "hidden";
    const fermer = () => { v.remove(); document.body.style.overflow = ""; };
    v.querySelector("#pc-quitter").onclick = async () => { if (faites === 0 || (await window.thcDemander("Quitter la leçon ? Votre progression dans ce module sera perdue.", { ok: "Quitter" }))) fermer(); };
    const corps = v.querySelector("#pc-corps"), pied = v.querySelector("#pc-pied");
    const maj = () => { v.querySelector("#pc-pb").style.width = Math.round((faites / total) * 100) + "%"; v.querySelector("#pc-xp").textContent = "⚡ " + gagne; };

    const bouton = (texte, actif, f) => { pied.className = "pc-pied"; pied.innerHTML = `<button class="btn plein" ${actif ? "" : "disabled"}>${texte}</button>`; pied.querySelector("button").onclick = f; return pied.querySelector("button"); };
    const resultat = (ok, item, bonne, explication, points) => {
      if (ok) { faites++; if (!item.reprise) gagne += points; } else { erreurs++; file.push({ e: item.e, reprise: true }); }
      maj();
      pied.className = "pc-pied " + (ok ? "bon" : "faux");
      pied.innerHTML = `<div class="pc-retour"><b>${ok ? (item.reprise ? "C'est ça !" : ["Excellent !", "Bravo !", "Parfait !"][Math.floor(Math.random() * 3)]) : "Pas tout à fait…"}</b>
        ${!ok && bonne ? `<span>Bonne réponse : ${esc(bonne)}</span>` : ""}${explication ? `<span>${esc(explication)}</span>` : ""}</div>
        <button class="btn plein">${ok ? "Continuer" : "Compris"}</button>`;
      pied.querySelector("button").onclick = suivant;
      if (navigator.vibrate) navigator.vibrate(ok ? 20 : [40, 40, 40]);
    };

    function suivant() {
      const item = file.shift();
      if (!item) return fin();
      const e = item.e;
      corps.scrollTop = 0;
      if (item.reprise) corps.innerHTML = '<p class="pc-reprise">On réessaie</p>'; else corps.innerHTML = "";
      if (e.type === "lecon") {
        corps.insertAdjacentHTML("beforeend", `<div class="pc-type">À retenir</div><p class="pc-texte">${esc(e.texte)}</p>`);
        bouton("Continuer", true, () => { faites++; maj(); suivant(); });
      } else if (e.type === "extrait") {
        const id = (String(e.youtube).match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/) || [])[1] || e.youtube;
        corps.insertAdjacentHTML("beforeend", `<div class="pc-type">Extrait</div><h2>${esc(e.titre)}</h2>
          <div class="pc-video"><iframe src="https://www.youtube-nocookie.com/embed/${esc(id)}?start=${Number(e.debut) || 0}${e.fin ? "&end=" + Number(e.fin) : ""}" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`);
        bouton("Continuer", true, () => { faites++; maj(); suivant(); });
      } else if (e.type === "qcm" || e.type === "vf") {
        const choix = e.type === "vf" ? [{ t: "Vrai", ok: e.vrai === true }, { t: "Faux", ok: e.vrai === false }] : melanger(e.choix.map((t, i) => ({ t, ok: i === e.bonne })));
        corps.insertAdjacentHTML("beforeend", `<div class="pc-type">${e.type === "vf" ? "Vrai ou faux ?" : "Question"}</div><h2>${esc(e.question || e.affirmation)}</h2>
          <div class="pc-choix ${e.type === "vf" ? "deux" : ""}">${choix.map((c, i) => `<button data-i="${i}">${esc(c.t)}</button>`).join("")}</div>`);
        let pris = null;
        const valider = bouton("Vérifier", false, () => {
          corps.querySelectorAll(".pc-choix button").forEach((b, i) => { b.disabled = true; if (choix[i].ok) b.classList.add("bon"); else if (i === pris) b.classList.add("faux"); });
          resultat(choix[pris].ok, item, choix.find((c) => c.ok).t, e.explication, 10);
        });
        corps.querySelectorAll(".pc-choix button").forEach((b) => (b.onclick = () => { corps.querySelectorAll(".pc-choix button").forEach((x) => x.classList.remove("choisi")); b.classList.add("choisi"); pris = Number(b.dataset.i); valider.disabled = false; }));
      } else if (e.type === "paires") {
        const gauche = melanger(e.paires.map((p, i) => ({ t: p[0], i }))), droite = melanger(e.paires.map((p, i) => ({ t: p[1], i })));
        corps.insertAdjacentHTML("beforeend", `<div class="pc-type">Associer</div><h2>${esc(e.consigne)}</h2>
          <div class="pc-paires"><div>${gauche.map((x) => `<button data-g="${x.i}">${esc(x.t)}</button>`).join("")}</div><div>${droite.map((x) => `<button data-d="${x.i}">${esc(x.t)}</button>`).join("")}</div></div>`);
        pied.className = "pc-pied"; pied.innerHTML = '<p class="meta" style="text-align:center">Touchez un élément à gauche puis son partenaire à droite.</p>';
        let sel = null, trouvees = 0, rates = 0;
        corps.querySelectorAll("[data-g]").forEach((b) => (b.onclick = () => { corps.querySelectorAll("[data-g]").forEach((x) => x.classList.remove("choisi")); b.classList.add("choisi"); sel = b; }));
        corps.querySelectorAll("[data-d]").forEach((b) => (b.onclick = () => {
          if (!sel) return;
          if (sel.dataset.g === b.dataset.d) {
            [sel, b].forEach((x) => { x.classList.remove("choisi"); x.classList.add("bon"); x.disabled = true; }); sel = null; trouvees++;
            if (trouvees === e.paires.length) { faites++; if (!item.reprise) gagne += rates ? 5 : 10; maj(); resultatPaires(rates); }
          } else { rates++; erreurs++; b.classList.add("faux"); setTimeout(() => b.classList.remove("faux"), 450); if (navigator.vibrate) navigator.vibrate(40); }
        }));
        const resultatPaires = (r) => {
          pied.className = "pc-pied bon";
          pied.innerHTML = `<div class="pc-retour"><b>${r ? "Toutes les paires trouvées !" : "Sans faute !"}</b>${e.explication ? `<span>${esc(e.explication)}</span>` : ""}</div><button class="btn plein">Continuer</button>`;
          pied.querySelector("button").onclick = suivant;
        };
      } else if (e.type === "ordre") {
        const melange = melanger(e.elements.map((t, i) => ({ t, i })));
        let choisis = [];
        corps.insertAdjacentHTML("beforeend", `<div class="pc-type">Remettre dans l'ordre</div><h2>${esc(e.consigne)}</h2>
          <ol class="pc-ordre-reponse" id="pc-rep"></ol><div class="pc-ordre-choix" id="pc-dispo"></div>`);
        const valider = bouton("Vérifier", false, () => {
          corps.querySelectorAll("button").forEach((b) => (b.disabled = true));
          const ok = choisis.every((x, k) => x.i === k);
          resultat(ok, item, ok ? "" : e.elements.map((t, k) => `${k + 1}. ${t}`).join("  ·  "), e.explication, 20);
        });
        const rendre = () => {
          corps.querySelector("#pc-rep").innerHTML = choisis.map((x, k) => `<li><button data-r="${k}">${esc(x.t)}</button></li>`).join("") || '<li class="meta">Touchez les étapes dans l\'ordre</li>';
          corps.querySelector("#pc-dispo").innerHTML = melange.filter((x) => !choisis.includes(x)).map((x) => `<button data-o="${x.i}">${esc(x.t)}</button>`).join("");
          corps.querySelectorAll("[data-o]").forEach((b) => (b.onclick = () => { choisis.push(melange.find((x) => String(x.i) === b.dataset.o)); rendre(); }));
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
      corps.innerHTML = `<div class="pc-fin"><div class="pc-fin-emoji">${esc(M.emoji)}</div>
        <p class="sur-titre or">Module terminé</p><h2>${esc(M.titre)}</h2>
        <div class="pc-stats" style="margin-top:22px"><div><b>⚡ ${xp}</b><span>XP gagnés</span></div><div><b>🔥 ${s}</b><span>${s > 1 ? "jours" : "jour"}</span></div><div><b>🏅</b><span>${esc(M.badge)}</span></div></div>
        ${bonus ? '<p class="or" style="margin-top:14px">+10 XP de bonus : sans faute !</p>' : ""}</div>`;
      pied.className = "pc-pied"; pied.innerHTML = '<button class="btn plein">Continuer</button>';
      try { await api.sauverModule(P.slug, M.id, xp); } catch (er) { /* hors ligne : on garde l'affichage */ }
      pied.querySelector("button").onclick = () => { fermer(); window.pageParcours(ctx, P.slug); };
    }
    maj(); suivant();
  }
})();
