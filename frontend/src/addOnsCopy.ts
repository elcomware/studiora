import type { InterfaceLocale } from "./i18n/messages";

// The Add-ons screen's own texts. They load with the screen, not at start.
const english = {
  hint: "Paid extras for Studiora on this computer. Your projects open and export without them.",
  key: "Licence key",
  otherKey: "Add another licence key",
  covers: "For {names}",
  keyHelp: "It is in the email you got after buying.",
  activate: "Activate",
  working: "Working…",
  licence: "Licences",
  keyEnding: "Key ending in {end}",
  fromFile: "Added from a file",
  updates: "New versions until",
  always: "Always",
  updatesHelp: "What you have keeps working after that date.",
  refresh: "Check for new versions",
  remove: "Remove from this computer",
  removeAsk: "Remove this licence from this computer? Its add-ons stop working here, and you can use the key on another computer.",
  installed: "In use",
  none: "No add-ons yet.",
  leftOut: "Not in use",
  offline: "Computer without internet",
  offlineHelp: "Save a request file and open {page} with it on a computer with internet. Bring back the files you get there.",
  saveRequest: "Save request file…",
  saveWhere: "Where should the request file go?",
  addFile: "Add from file…",
  activated: "The licence is active on this computer.",
  upToDate: "Everything is up to date.",
  removed: "The licence was removed from this computer.",
  added: "The files were added.",
  saved: "Request file saved: {path}",
  tooLarge: "{name} is too large to be an add-on.",
};
type Key = keyof typeof english;

const french: Record<Key, string> = {
  hint: "Des compléments payants pour Studiora sur cet ordinateur. Vos projets s’ouvrent et s’exportent sans eux.",
  key: "Clé de licence",
  otherKey: "Ajouter une autre clé de licence",
  covers: "Pour {names}",
  keyHelp: "Elle se trouve dans l’e-mail reçu après l’achat.",
  activate: "Activer",
  working: "En cours…",
  licence: "Licences",
  keyEnding: "Clé se terminant par {end}",
  fromFile: "Ajoutée depuis un fichier",
  updates: "Nouvelles versions jusqu’au",
  always: "Toujours",
  updatesHelp: "Ce que vous avez continue de fonctionner après cette date.",
  refresh: "Chercher de nouvelles versions",
  remove: "Retirer de cet ordinateur",
  removeAsk: "Retirer cette licence de cet ordinateur ? Ses extensions n’y fonctionneront plus, et la clé pourra servir sur un autre ordinateur.",
  installed: "Utilisées",
  none: "Aucune extension pour le moment.",
  leftOut: "Non utilisées",
  offline: "Ordinateur sans internet",
  offlineHelp: "Enregistrez un fichier de demande et utilisez-le sur {page} depuis un ordinateur connecté. Rapportez les fichiers obtenus.",
  saveRequest: "Enregistrer la demande…",
  saveWhere: "Où enregistrer le fichier de demande ?",
  addFile: "Ajouter depuis un fichier…",
  activated: "La licence est active sur cet ordinateur.",
  upToDate: "Tout est à jour.",
  removed: "La licence a été retirée de cet ordinateur.",
  added: "Les fichiers ont été ajoutés.",
  saved: "Fichier de demande enregistré : {path}",
  tooLarge: "{name} est trop volumineux pour être une extension.",
};

// Every code of the activation service and of internal/application/activation.
const problems: Record<string, Record<InterfaceLocale, string>> = {
  bad_request: { en: "This does not look like a licence key. Copy it again from the email.", fr: "Ceci ne ressemble pas à une clé de licence. Copiez-la de nouveau depuis l’e-mail." },
  key_unknown: { en: "This key is not known. Check that you copied all of it.", fr: "Cette clé est inconnue. Vérifiez que vous l’avez copiée en entier." },
  key_expired: { en: "This key has ended, so it cannot be used on a new computer. Renew it first.", fr: "Cette clé est arrivée à son terme : elle ne peut pas servir sur un nouvel ordinateur. Renouvelez-la d’abord." },
  places_full: { en: "This key is already used on all its computers. Remove it from one of them first.", fr: "Cette clé est déjà utilisée sur tous ses ordinateurs. Retirez-la d’abord de l’un d’eux." },
  already_active: { en: "This key is already active on this computer. Contact the shop where you bought it.", fr: "Cette clé est déjà active sur cet ordinateur. Contactez la boutique où vous l’avez achetée." },
  no_place: { en: "The shop no longer lists this computer. Remove its licence here, then use your key again.", fr: "La boutique ne connaît plus cet ordinateur. Retirez sa licence ici, puis utilisez de nouveau votre clé." },
  withdrawn: { en: "A licence was withdrawn, so its add-ons stopped.", fr: "Une licence a été annulée : ses extensions sont arrêtées." },
  offline: { en: "The licence service could not be reached. Nothing has changed. Check your internet connection and try again.", fr: "Le service de licences est injoignable. Rien n’a changé. Vérifiez votre connexion internet et réessayez." },
  packs_failed: { en: "The licence is active, but an add-on could not be downloaded. Choose “Check for new versions” to try again.", fr: "La licence est active, mais une extension n’a pas pu être téléchargée. Choisissez « Chercher de nouvelles versions » pour réessayer." },
  signature: { en: "This file was not made by Studiora, or it was changed.", fr: "Ce fichier ne vient pas de Studiora ou a été modifié." },
  damaged: { en: "This file is damaged. Download it again.", fr: "Ce fichier est endommagé. Téléchargez-le de nouveau." },
  not_covered: { en: "No licence here covers this version.", fr: "Aucune licence ici ne couvre cette version." },
  version: { en: "Update Studiora to use this.", fr: "Mettez Studiora à jour pour l’utiliser." },
  computer: { en: "This licence was made for another computer.", fr: "Cette licence a été faite pour un autre ordinateur." },
  no_licence: { en: "Add your licence to use the add-ons on this computer.", fr: "Ajoutez votre licence pour utiliser les extensions de cet ordinateur." },
  other: { en: "This did not work. Nothing has changed.", fr: "Cela n’a pas fonctionné. Rien n’a changé." },
};

export const addOnText = (locale: InterfaceLocale, key: Key, values: Record<string, string> = {}): string =>
  (locale === "fr" ? french : english)[key].replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");

export const addOnProblem = (locale: InterfaceLocale, code: string): string => (problems[code] ?? problems.other)[locale];

export const problemCodes = Object.keys(problems);
