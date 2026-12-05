import { HttpError } from "./auth";

// Filtre de base côté serveur (en plus de la modération native des fournisseurs).
// Bloque contenus sexuels, mineurs, deepfakes de personnalités, violence explicite.
const BLOCKED = [
  /\b(nude|nudity|naked|porn|sexual|nsfw|nu(e|s)?|porno|sexe|érotique)\b/i,
  /\b(child|kid|minor|teen|enfant|mineur|ado(lescent)?)\b.*\b(sex|nude|nu)\b/i,
  /\b(deepfake|face ?swap)\b/i,
  /\b(gore|beheading|décapit|torture)\b/i,
  /\b(trump|biden|macron|obama|putin|poutine|elon musk|taylor swift|joão lourenço|joao lourenco|dos santos)\b/i,
];

export function moderatePrompt(prompt: string) {
  for (const re of BLOCKED) {
    if (re.test(prompt))
      throw new HttpError(422, "Ce contenu n'est pas autorisé (contenu sensible ou personne réelle identifiable).");
  }
}
