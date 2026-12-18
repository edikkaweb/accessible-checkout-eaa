# Paiement accessible · Accessible checkout

[Comparer deux commandes de 52 € sur Edikka](https://www.edikka.com/bibliotheque/paiement-accessible-eaa#experiment) · [Compare two €52 orders on Edikka](https://www.edikka.com/en/library/accessible-checkout-eaa#experiment)

[Preuves en français](index.html) · [Evidence in English](index-en.html)

## Rejouer le modèle

Extrayez le dossier. Avec Node.js 22, lancez `node replay.mjs` depuis ce dossier. Le script compare le résultat du moteur aux attentes écrites dans le test et aux deux fichiers JSON. Un écart déclenche une erreur. Les calculs fonctionnent hors ligne, sans paquet supplémentaire. Pour vérifier les fichiers sur macOS, utilisez `shasum -a 256 -c SHA256SUMS`.

Cinq scénarios × trois quantités × deux livraisons donnent **30 combinaisons**. Les deux traductions décrivent la même série. À part, 100 livraisons simulées du même message produisent un seul reçu. Une référence ou une tentative différente laisse ce reçu inchangé.

- `engine.mjs` définit les transitions du modèle et la réception des notifications.
- `replay.mjs` décrit les résultats attendus et vérifie aussi les doubles activations et les réponses tardives.
- `app.mjs` relie ce moteur à l’interface Edikka. Ouvrez le labo sur Edikka pour le parcours interactif.
- `requests` compte les demandes de paiement, `checks` les vérifications, `confirmations` les accords connus. Zéro confirmation ne prouve aucun refus.

Les résultats portent sur le modèle de la version 2. Ils ne mesurent ni un prestataire, ni des débits réels, ni la conformité du parcours. Les 72 parcours archivés de la version 1 sont distincts.

## Reproduce the model

Extract the files. Run `node replay.mjs` from this folder using Node.js 22. It compares the engine output with explicit test expectations and both JSON files. A mismatch fails the run. No dependencies or network connection are required. On macOS, run `shasum -a 256 -c SHA256SUMS` to check the files.

Five scenarios × three quantities × two delivery options produce **30 combinations**. The translations cover the same runs. A separate test delivers one notification 100 times and issues one receipt. An unrelated order or attempt does not change it.

- `engine.mjs` implements state transitions and notification handling.
- `replay.mjs` specifies expected outcomes and checks double activation and late responses.
- `app.mjs` connects this engine to Edikka’s interface. Use the Edikka lab for the interactive exercise.
- `requests` counts payment requests, `checks` counts status checks and `confirmations` counts known approvals. No confirmation does not imply a decline.

These results describe the version 2 model. They cannot establish provider behaviour, actual charges or compliance. The 72 archived version 1 runs form a separate series.

Edikka · Bertrand Morel · 18 December 2026
