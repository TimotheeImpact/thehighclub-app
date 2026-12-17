// Réglages de l'appli. Laisser vide = mode démo (données d'exemple, rien n'est enregistré).
// Clé PUBLIQUE (publishable) uniquement : ne jamais mettre la clé secrète ici.
// Pour revoir la démo sans toucher à ce fichier : ajouter ?demo à l'adresse.
window.THC_CONFIG = /[?&]demo\b/.test(location.search) ? {} : {
  supabaseUrl: "https://cbzumaecsicqncdcinuo.supabase.co",
  supabaseCle: "sb_publishable_vfiypyXuPZ0Ly0aBoj-Upw_xt3v8QFZ",
};
