# Backpack Dive

Dieci oggetti sono caduti dal tuo zaino. Esplora la baia, cerca fra le rocce e segui i pesci che ne hanno portati via alcuni. Se finisce l’ossigeno, la mamma viene a prenderti e ti riporta alla barca. Gli oggetti recuperati restano nello zaino.

In superficie puoi orientarti con il faro, il borgo e i faraglioni. Sott’acqua, 13.237 pesci nuotano in 781 banchi. Cerca i cavallucci marini tra le alghe, osserva i granchi sulla sabbia e visita le grotte per incontrare i polpi.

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
| Pausa | Pulsante pausa | Esc o P |

Per raggiungere un luogo scegli la destinazione sulla mappa e premi «Nuota qui». Per tornare in superficie da una grotta puoi usare «Risali» nella mappa. L’ossigeno si ricarica mentre nuoti a pelo d’acqua. Gli oggetti in vista hanno un riflesso dorato.

In pausa puoi cambiare il nome della protagonista e regolare la musica separatamente dagli effetti. Il nome resta in memoria durante la partita. I progressi e la preferenza per la musica vengono salvati nel browser sul dispositivo in uso.

## Sviluppo

Il gioco usa JavaScript, Three.js e WebGL 2, con un renderer software per i browser privi di WebGL. Web Audio riproduce il brano originale, le pinne e il suono della raccolta, e genera gli altri effetti durante il gioco. Il sito è statico e non richiede un servizio esterno.

Per avviarlo in locale esegui `python3 -m http.server 8000` dalla cartella del progetto e apri [localhost](http://localhost:8000/). Per rigenerare il file autonomo esegui `python3 offline.py` con esbuild 0.25 nel PATH, oppure passa il percorso dell’eseguibile come argomento.

Le licenze di [Three.js](./three-LICENSE.txt) e dei caratteri [del titolo](./title-OFL.txt) e [dell’interfaccia](./sans-OFL.txt) sono incluse nel progetto.
