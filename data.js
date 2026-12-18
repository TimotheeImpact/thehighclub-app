// Couche de données : Supabase en vrai, ou démo en mémoire si config.js est vide.
(function () {
  const cfg = window.THC_CONFIG || {};
  const DEMO = !cfg.supabaseUrl;

  // ------------------------------------------------------------------ DEMO
  function demo() {
    const moi = "u0";
    const j = (d, h = 19) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, 0, 0, 0); return x.toISOString(); };
    const db = {
      profils: [
        { id: "u0", prenom: "Camille", nom: "Exemple", secteur: "Investissement", titre: "Analyste investissement", entreprise: "Foncière Exemple", ville: "Paris", bio: "Passionnée de bureaux et de reconversion d'actifs.", linkedin: "", centres: ["Bureaux", "Investissement durable"], experiences: [{ poste: "Analyste", entreprise: "Foncière Exemple", debut: "2025", fin: "" }], formations: [{ diplome: "Master 2 Immobilier", ecole: "École Exemple", annee: "2025" }], visible: true },
        { id: "u1", prenom: "Hugo", nom: "Martin", secteur: "Asset management", titre: "Asset manager", entreprise: "Gestionnaire Alpha", ville: "Paris", bio: "Asset management bureaux et logistique.", centres: ["Logistique", "Asset management"], experiences: [], formations: [], visible: true },
        { id: "u2", prenom: "Inès", nom: "Bernard", secteur: "Promotion et développement", titre: "Chargée de développement", entreprise: "Promoteur Beta", ville: "Lyon", bio: "Montage d'opérations résidentielles.", centres: ["Résidentiel", "Urbanisme"], experiences: [], formations: [], visible: true },
        { id: "u3", prenom: "Louis", nom: "Petit", secteur: "Conseil et transaction", titre: "Consultant data centers", entreprise: "Cabinet Gamma", ville: "Paris", bio: "Data centers, énergie et IA.", centres: ["Data centers", "Innovation / IA"], experiences: [], formations: [], visible: true },
        { id: "u4", prenom: "Sarah", nom: "Lefèvre", secteur: "Conseil et transaction", titre: "Juriste immobilier", entreprise: "Cabinet Delta", ville: "Paris", bio: "Baux commerciaux et VEFA.", centres: ["Juridique"], experiences: [], formations: [], visible: true },
      ],
      actus: [
        { id: 1, titre: "Bienvenue sur l'appli The High Club", texte: "Retrouvez ici les événements du club, les offres de nos partenaires et tous les membres. Complétez votre profil pour apparaître dans l'annuaire.", publie_le: j(-1, 9) },
        { id: 2, titre: "La Soirée The High Club, jeudi 14 janvier", texte: "Data centers, investissement et ville de demain : nos intervenants partageront leur regard sur les enjeux du secteur. Rendez-vous à 18h30.", publie_le: j(-3, 9) },
      ],
      evenements: [
        { id: 1, titre: "La Soirée The High Club", debut: "2027-01-14T18:30:00+01:00", fin: "2027-01-14T22:00:00+01:00", lieu: "Paris 10e", description: "Conférence puis cocktail avec nos intervenants et partenaires.", lien: "" },
        { id: 2, titre: "Visite de site", debut: "2027-02-25T09:00:00+01:00", fin: "2027-02-25T10:30:00+01:00", lieu: "Île-de-France", description: "Visite réservée aux membres. Places limitées.", lien: "" },
      ],
      offres: [
        { id: 1, titre: "Analyste investissement (H/F)", entreprise: "Foncière Exemple", type: "CDI", lieu: "Paris", description: "Exemple d'offre : analyse d'acquisitions bureaux.", lien: "", contact_id: "u1", publie_le: j(-2) },
        { id: 2, titre: "Stage asset management", entreprise: "Gestionnaire Alpha", type: "Stage", lieu: "Paris", description: "Exemple d'offre : 6 mois à partir de janvier.", lien: "", contact_id: "u1", publie_le: j(-4) },
        { id: 3, titre: "Alternance développement foncier", entreprise: "Promoteur Beta", type: "Alternance", lieu: "Lyon", description: "Exemple d'offre.", lien: "", contact_id: "u2", publie_le: j(-6) },
      ],
      conversations: [{ id: 1, a: "u0", b: "u3", maj_le: j(0, 10) }],
      messages: [
        { id: 1, conversation_id: 1, auteur: "u3", texte: "Bonjour Camille, ravi de te retrouver le 14 !", envoye_le: j(0, 10), lu: false },
      ],
      blocages: [],
    };
    let session = null, nextId = 100;
    const listeners = [];
    const clone = (x) => JSON.parse(JSON.stringify(x));
    return {
      demo: true,
      async session() { return session; },
      async verifierCode(email, code) { return !!email && code.trim().length >= 4; },
      async envoyerCode() { return true; },
      async validerOtp(email, token) { if (token.trim().length < 6) throw new Error("Code incorrect"); session = { user: { id: moi, email } }; return session; },
      async deconnexion() { session = null; },
      async connexionDirecte() { return false; },
      async supprimerCompte() { session = null; try { Object.keys(localStorage).filter((k) => k.startsWith("thc")).forEach((k) => localStorage.removeItem(k)); } catch (e) {} },
      async role() { return "admin"; },
      moi: () => moi,
      async actus() { return clone(db.actus).sort((a, b) => b.publie_le.localeCompare(a.publie_le)); },
      async evenements() { return clone(db.evenements).sort((a, b) => a.debut.localeCompare(b.debut)); },
      async offres() { return clone(db.offres).sort((a, b) => b.publie_le.localeCompare(a.publie_le)); },
      async profils() { return clone(db.profils.filter((p) => p.visible || p.id === moi)); },
      async profil(id) { return clone(db.profils.find((p) => p.id === id)); },
      async sauverProfil(p) { const i = db.profils.findIndex((x) => x.id === moi); db.profils[i] = { ...db.profils[i], ...p }; },
      async deposer(bucket, file) { return URL.createObjectURL(file); },
      async url(bucket, path) { return path; },
      async publier(table, obj) { obj.id = nextId++; if (table !== "evenements") obj.publie_le = new Date().toISOString(); db[table].push(obj); },
      async supprimer(table, id) { db[table] = db[table].filter((x) => x.id !== id); },
      async conversations() {
        return db.conversations.filter((c) => c.a === moi || c.b === moi).map((c) => {
          const autre = db.profils.find((p) => p.id === (c.a === moi ? c.b : c.a));
          const ms = db.messages.filter((m) => m.conversation_id === c.id);
          return { id: c.id, autre: clone(autre), dernier: clone(ms[ms.length - 1] || null), non_lus: ms.filter((m) => !m.lu && m.auteur !== moi).length, maj_le: c.maj_le };
        }).sort((x, y) => y.maj_le.localeCompare(x.maj_le));
      },
      async ouvrirConversation(autre) {
        const [a, b] = [moi, autre].sort();
        let c = db.conversations.find((x) => x.a === a && x.b === b);
        if (!c) { c = { id: nextId++, a, b, maj_le: new Date().toISOString() }; db.conversations.push(c); }
        return c.id;
      },
      async messages(cid) { return clone(db.messages.filter((m) => m.conversation_id === cid)); },
      async envoyer(cid, texte) {
        const m = { id: nextId++, conversation_id: cid, auteur: moi, texte, envoye_le: new Date().toISOString(), lu: false };
        db.messages.push(m); db.conversations.find((c) => c.id === cid).maj_le = m.envoye_le;
        listeners.forEach((f) => f(clone(m)));
        // petite réponse automatique pour la démo
        setTimeout(() => {
          const c = db.conversations.find((x) => x.id === cid); const autre = c.a === moi ? c.b : c.a;
          const r = { id: nextId++, conversation_id: cid, auteur: autre, texte: "Avec plaisir, on en parle à la prochaine soirée !", envoye_le: new Date().toISOString(), lu: false };
          db.messages.push(r); c.maj_le = r.envoye_le; listeners.forEach((f) => f(clone(r)));
        }, 1500);
      },
      async marquerLu(cid) { db.messages.forEach((m) => { if (m.conversation_id === cid && m.auteur !== moi) m.lu = true; }); },
      ecouterMessages(f) { listeners.push(f); },
      async bloquer(id) { db.blocages.push({ qui: moi, bloque: id }); },
      async signaler() { return true; },
      async progression(slug) { return JSON.parse(localStorage.getItem("thc-parcours-" + slug) || "{}"); },
      async sauverModule(slug, module, xp) { const p = JSON.parse(localStorage.getItem("thc-parcours-" + slug) || "{}"); p[module] = Math.max(p[module] || 0, xp); localStorage.setItem("thc-parcours-" + slug, JSON.stringify(p)); },
      async classement(slug) {
        const p = JSON.parse(localStorage.getItem("thc-parcours-" + slug) || "{}"); const moiXp = Object.values(p).reduce((a, b) => a + b, 0);
        return [{ id: "u3", nom: "Louis P.", xp: 180 }, { id: "u1", nom: "Hugo M.", xp: 120 }, { id: moi, nom: "Camille E.", xp: moiXp }, { id: "u2", nom: "Inès B.", xp: 40 }].sort((a, b) => b.xp - a.xp);
      },
    };
  }

  // -------------------------------------------------------------- SUPABASE
  function vrai() {
    const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseCle, { auth: { persistSession: true } });
    let moi = null;
    const ok = (r) => { if (r.error) throw r.error; return r.data; };
    const api = {
      demo: false,
      async session() {
        const { data } = await sb.auth.getSession();
        moi = data.session?.user?.id || null;
        // Arrivée par le lien du mail : on relie le compte au membre (sans effet si déjà fait)
        if (data.session) { const r = await sb.rpc("activer_compte"); if (r.error) { await sb.auth.signOut(); moi = null; return null; } }
        return data.session;
      },
      async verifierCode(email, code) { return ok(await sb.rpc("verifier_code", { p_email: email, p_code: code })); },
      async envoyerCode(email) { ok(await sb.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname } })); },
      async validerOtp(email, token) {
        const d = ok(await sb.auth.verifyOtp({ email: email.trim().toLowerCase(), token: token.trim(), type: "email" }));
        moi = d.user.id; ok(await sb.rpc("activer_compte")); return d.session;
      },
      async deconnexion() { await sb.auth.signOut(); moi = null; },
      // Compte de test (vérification Google Play) : mot de passe = code membre
      async connexionDirecte(email, code) {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: code.trim().toUpperCase() });
        if (error) return false;
        const r = await sb.rpc("activer_compte");
        if (r.error) { await sb.auth.signOut(); return false; }
        moi = (await sb.auth.getUser()).data.user.id; return true;
      },
      async supprimerCompte() {
        for (const b of ["photos", "cv"]) {
          const { data } = await sb.storage.from(b).list(moi, { limit: 100 });
          if (data && data.length) await sb.storage.from(b).remove(data.map((f) => `${moi}/${f.name}`));
        }
        ok(await sb.rpc("supprimer_mon_compte"));
        await sb.auth.signOut(); moi = null;
        try { Object.keys(localStorage).filter((k) => k.startsWith("thc")).forEach((k) => localStorage.removeItem(k)); } catch (e) {}
      },
      async role() { return ok(await sb.rpc("mon_role")); },
      moi: () => moi,
      async actus() { return ok(await sb.from("actus").select("*").order("publie_le", { ascending: false }).limit(50)); },
      async evenements() { return ok(await sb.from("evenements").select("*").gte("debut", new Date(Date.now() - 864e5).toISOString()).order("debut")); },
      async offres() { return ok(await sb.from("offres").select("*").eq("active", true).order("publie_le", { ascending: false })); },
      async profils() { return ok(await sb.from("profils").select("*").order("nom")); },
      async profil(id) { return ok(await sb.from("profils").select("*").eq("id", id).maybeSingle()); },
      async sauverProfil(p) { ok(await sb.from("profils").update({ ...p, maj_le: new Date().toISOString() }).eq("id", moi)); },
      async deposer(bucket, file) {
        const ext = (file.name.split(".").pop() || "bin").toLowerCase();
        const path = `${moi}/${bucket}-${Date.now()}.${ext}`;
        ok(await sb.storage.from(bucket).upload(path, file, { upsert: true }));
        return path;
      },
      async url(bucket, path) {
        if (!path) return "";
        const d = ok(await sb.storage.from(bucket).createSignedUrl(path, 3600));
        return d.signedUrl;
      },
      async publier(table, obj) { ok(await sb.from(table).insert(obj)); },
      async supprimer(table, id) { ok(await sb.from(table).delete().eq("id", id)); },
      async conversations() {
        const cs = ok(await sb.from("conversations").select("*").order("maj_le", { ascending: false }));
        if (!cs.length) return [];
        const ids = cs.map((c) => (c.a === moi ? c.b : c.a));
        const ps = ok(await sb.from("profils").select("id,prenom,nom,titre,entreprise,photo").in("id", ids));
        const ms = ok(await sb.from("messages").select("*").in("conversation_id", cs.map((c) => c.id)).order("envoye_le", { ascending: false }).limit(500));
        return cs.map((c) => {
          const autreId = c.a === moi ? c.b : c.a;
          const leurs = ms.filter((m) => m.conversation_id === c.id);
          return { id: c.id, autre: ps.find((p) => p.id === autreId) || { id: autreId, prenom: "Membre" }, dernier: leurs[0] || null, non_lus: leurs.filter((m) => !m.lu && m.auteur !== moi).length, maj_le: c.maj_le };
        });
      },
      async ouvrirConversation(autre) { return ok(await sb.rpc("ouvrir_conversation", { autre })); },
      async messages(cid) { return ok(await sb.from("messages").select("*").eq("conversation_id", cid).order("envoye_le").limit(500)); },
      async envoyer(cid, texte) { ok(await sb.from("messages").insert({ conversation_id: cid, texte })); },
      async marquerLu(cid) { await sb.from("messages").update({ lu: true }).eq("conversation_id", cid).neq("auteur", moi).eq("lu", false); },
      ecouterMessages(f) {
        sb.channel("messages").on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (p) => f(p.new)).subscribe();
      },
      async bloquer(id) { ok(await sb.from("blocages").insert({ bloque: id })); },
      async signaler(cible, message_id, raison) { ok(await sb.from("signalements").insert({ cible, message_id, raison })); },
      async progression(slug) {
        const r = ok(await sb.from("parcours_progression").select("module,xp").eq("parcours", slug).eq("membre", moi));
        return Object.fromEntries(r.map((x) => [x.module, x.xp]));
      },
      async sauverModule(slug, module, xp) {
        const avant = (await api.progression(slug))[module] || 0;
        ok(await sb.from("parcours_progression").upsert({ membre: moi, parcours: slug, module, xp: Math.max(avant, xp) }));
      },
      async classement(slug) { return ok(await sb.rpc("classement_parcours", { p: slug })); },
    };
    return api;
  }

  const impl = DEMO ? demo() : vrai();
  impl.parcoursListe = async () => {
    const slugs = await (await fetch("parcours/index.json", { cache: "no-cache" })).json();
    return Promise.all(slugs.map((s) => impl.parcoursContenu(s)));
  };
  const cache = {};
  impl.parcoursContenu = async (slug) => cache[slug] || (cache[slug] = await (await fetch(`parcours/${slug}.json`, { cache: "no-cache" })).json());
  window.THC = impl;
})();
