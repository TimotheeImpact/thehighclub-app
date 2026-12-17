# Appli The High Club (bêta)

Appli web installable (iPhone, Android) sans store : on ouvre le lien ou le QR code, puis « Ajouter à l'écran d'accueil ».

- `config.js` vide = mode démo (données d'exemple). Coller l'URL et la clé publique Supabase pour passer en vrai.
- `supabase/01-schema.sql` : toute la base (membres + codes, profils, offres, événements, actu, chat, blocage/signalement, parcours, classement). À coller une fois dans Supabase > SQL Editor.
- Ajouter un membre : table `membres` (email en minuscules, code personnel type THC-4F7K, prénom, nom ; role = admin pour le bureau).
- Les admins publient actu / événements / offres directement dans l'appli (bouton +).
- Parcours : un fichier JSON par parcours dans `parcours/` (même format que les parcours Impact ESTP), listé dans `parcours/index.json`.
- `parcours/promotion-immobiliere.json` = BROUILLON à faire valider par Nexity avant diffusion.
