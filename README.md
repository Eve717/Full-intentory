# Full Inventory

Full Inventory is an interactive archival game prototype about how bodies, data, and relationships become assets after death.

The player enters a fictional posthumous archive called BPAS and investigates three categories of evidence:

- Organic Assets
- Digital Estate
- Relational Estate

Each room contains clickable clue objects. Once enough clues are registered, the player unlocks a witness testimony sequence and can type questions into the testimony interface. The project uses a controlled scripted response system rather than a live online language model, so the narrative stays consistent while still giving the player conversational interaction.

## How to Run

Open `index.html` in a browser.

No build step or server is required. The current playable demo is a static HTML, CSS, and JavaScript project.

## Project Structure

- `index.html` contains the page structure.
- `styles.css` controls the visual design, room layouts, clue book, evidence overlay, and testimony screen.
- `app.js` controls game state, room navigation, clue registration, sound effects, testimony progression, and question responses.
- `assets/` contains generated room images, clue images, character portraits, countdown images, and interface backgrounds.

## Main Interaction Flow

1. The player opens the case board.
2. The player enters one of the three evidence rooms.
3. The player clicks objects in the room to collect clues.
4. The room unlocks testimony after enough clues are found.
5. A witness card appears with dialogue connected to that room.
6. The player can ask typed questions about the record, the witness, or the discovered objects.

## Concept

The project asks whether a person can ever be fully inventoried. BPAS can classify organs, accounts, files, access keys, forms, and witness statements, but the final relational asset remains unresolved. The game uses bureaucratic procedures as a narrative device: every click makes the system more complete, while also showing what the system cannot hold.

## Evidence of Sustained Effort

The project developed through multiple visible iterations:

- a case board and archive interface
- three asset categories and room scenes
- generated clue images and replacement images when objects looked too similar
- global click sounds and room-specific pickup sounds
- removal of video playback in favour of witness testimony
- scripted question handling with room-specific witness responses
- redesigned testimony background and character cards

## Credits and References

Built with HTML, CSS, and JavaScript.

Conceptual and technical references include:

- Ian Bogost, `Persuasive Games`
- Jacques Derrida, `Archive Fever`
- Tracy Fullerton, `Game Design Workshop`
- HTML Living Standard: https://html.spec.whatwg.org/
- MDN Web Docs: https://developer.mozilla.org/
