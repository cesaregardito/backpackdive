# Backpack Dive

Lia ha perso dieci oggetti dal suo zaino. Esplora la baia, cerca fra le rocce e segui i pesci che hanno portato via alcuni oggetti. Se finisce l’ossigeno, la mamma viene a prendere Lia e la riporta alla barca. Gli oggetti recuperati restano nello zaino.

## Gioca

Scarica [Backpack-Dive.html](./Backpack-Dive.html) e aprilo nel browser per giocare offline. Per giocare su telefono dal web, il progetto si può servire con GitHub Pages dalla radice di `main`.

| Azione | Telefono e tablet | Computer |
| --- | --- | --- |
| Nuota e gira | Levetta a sinistra | WASD o frecce |
| Guarda intorno | Trascina un dito sul mare | Trascina il mouse |
| Sali e scendi | Pulsanti ↑ e ↓ a destra | Spazio e C |
| Raggiungi un oggetto | Tocca l’oggetto | Fai clic sull’oggetto |
| Apri la mappa | Pulsante mappa | M |
| Leggi gli indizi | Pulsante zaino | Z |
| Attiva la bussola | Pulsante bussola | B |
| Risali dalla grotta | Tocca la bombola | Fai clic sulla bombola |
| Pausa | Pulsante pausa | Esc o P |

Per seguire una rotta, scegli un luogo sulla mappa o un oggetto nello zaino e tocca il rombo. La bombola si ricarica in superficie. Puoi nuotare a pelo d’acqua finché decidi di scendere. I progressi sono salvati nel browser sul dispositivo in uso.

## Sviluppo

Il gioco usa JavaScript, Three.js e WebGL 2, con un renderer software per i browser privi di WebGL. I suoni sono generati localmente con Web Audio. Il sito è statico e non richiede un servizio esterno.

Per avviarlo in locale esegui `python3 -m http.server 8000` dalla cartella del progetto e apri [localhost](http://localhost:8000/). Per rigenerare il file autonomo esegui `python3 offline.py` con esbuild 0.25 nel PATH, oppure passa il percorso dell’eseguibile come argomento.

Le licenze di [Three.js](./three-LICENSE.txt) e dei caratteri [del titolo](./title-OFL.txt) e [dell’interfaccia](./sans-OFL.txt) sono incluse nel progetto.
