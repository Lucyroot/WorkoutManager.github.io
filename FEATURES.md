# Funzionalità web

| Sezione | Cosa si può fare |
| --- | --- |
| Home | Cambiare giorno, avviare la scheda pianificata o un circuito suggerito, aggiungere pasti, acqua e attività, consultare la settimana |
| Sport | Gestire categorie, programmi e allenamenti anche indipendenti, riordinare gli esercizi, pianificare una data, importare ed esportare schede |
| Già fatto oggi | Da Home o Sport, selezionare una scheda e aggiungere esercizi anche scrivendo `Squat 3x10 42,5kg`. Si può salvare anche solo la scheda o solo gli esercizi. La durata è facoltativa. |
| Allenamento | Configurare preparazione, durata, serie, recupero, ripetizioni, carico e note. Pausa, ripresa, segnali acustici e conclusione manuale della serie senza durata |
| Alimentazione | Cercare nel catalogo locale, leggere un codice, creare alimenti e ricette, modificare porzioni e pasti, registrare o annullare acqua |
| Progressi | Vedere attività, minuti, calorie per giorno, misure e andamento del peso, aprire gli esercizi di una sessione conclusa |
| Profilo | Impostare nome, italiano o inglese, tema, obiettivi e calorie di mantenimento, esportare o ripristinare dati, usare il cloud se configurato |

## Giornata abituale

In Home, **Fatto** registra la scheda o l'attività di oggi senza avviare il timer. Per una scheda vengono copiate le serie e i carichi previsti. Puoi correggerli nell'agenda oppure annullare la registrazione rapida prima di modificarla. Il promemoria è visibile nella pagina.

Tocca calorie o macronutrienti per aprire il diario della data selezionata. **Aggiungi pasto** propone il tipo secondo l'ora locale. La colazione va dalle 5 alle 11, il pranzo dalle 12 alle 16 e la cena dalle 19 alle 23. Negli altri orari sono preselezionati gli spuntini. Puoi cambiare il tipo anche quando inserisci le quantità.

Dal diario scegli **Salva come abitudine** e seleziona i giorni e una modalità per quel pasto.

- **Manuale** rende disponibile il pasto in Aggiungi pasto.
- **Assistita** propone di confermarlo o saltarlo dalla Home. Apri la riga per modificare le porzioni solo per quel giorno.
- **Automatica** mostra una stima separata quando l'app è aperta in primo piano a partire dalle 5 per la colazione, dalle 12 per il pranzo, dalle 16 per gli spuntini e dalle 19 per la cena. Le stime entrano nei totali confermati e nei progressi solo dopo la conferma. Nessuna compilazione dei giorni di assenza.

I suggerimenti sono calcolati sul dispositivo da almeno quattro date precedenti. Per i pasti si confrontano gli ultimi 12 giorni registrati e gli ultimi 12 dello stesso giorno della settimana. Contano alimenti, porzioni e valori uguali in qualsiasi ordine. Le quattro date più recenti pesano il doppio nella scelta del candidato. Le soglie per proporre una revisione, un'abitudine o l'automazione sono il 50%, il 70% e l'85% delle date considerate. I pasti saltati esplicitamente contano come eccezioni. I giorni vuoti e le stime non alimentano l'apprendimento.

Per lo sport si considerano fino a dieci date dello stesso giorno della settimana con attività registrata. Dal 70% di ricorrenza si può creare una routine dalla settimana seguente. L'app non segna mai da sola un'attività come eseguita.

## Progressi

Seleziona la data finale e un periodo di 7, 30, 90, 180 o 365 giorni oppure tutto lo storico. Le sessioni pianificate non entrano nei calcoli. La panoramica mostra anche la settimana di calendario della data selezionata. I grafici con più punti hanno un cursore per leggere ogni osservazione.

- In **Profilo → Dati fisici e obiettivi** puoi compilare solo i campi che ti interessano. Il calcolatore del fabbisogno riutilizza età, sesso, altezza, livello di attività e ultima pesata disponibile.
- Dall’agenda o dal diario sportivo apri **Serie e sensazioni**. Correggi il lavoro effettivo, scegli lo sport, aggiungi valori personalizzati e registra le sensazioni. La registrazione veloce resta disponibile senza domande obbligatorie.
- **Corpo** confronta le misurazioni e mostra la media delle pesate disponibili nei sette giorni fino a ciascuna data.
- **Prestazioni** confronta le sessioni, distingue i massimi del periodo dai nuovi record e confronta i carichi a parità di ripetizioni. Il volume esterno somma kg per ripetizioni. Il massimale teorico usa Epley da 2 a 10 ripetizioni senza timer. Per una ripetizione si usa il carico stesso. Le stime sono approssimative. I giorni senza valutazioni non producono valori di sforzo.
- **Alimentazione** esclude i giorni mancanti e include i giorni parziali. Il rapporto proteine/peso usa l’ultima pesata disponibile alla data del pasto. L’acqua registrata non permette di diagnosticare problemi di salute.
- **Previsioni** mostra scenari a quattro settimane, usando una regressione lineare sulle date effettive. Servono almeno 5 date distinte, 21 giorni tra prima e ultima e almeno un dato negli ultimi 14 giorni. La finestra è limitata a 90 giorni. Per il carico si prende il massimo giornaliero a pari ripetizioni. La fascia è euristica, basata su dispersione residua, pendenza e margini minimi. Non è un intervallo di confidenza. Le soglie in `analytics.ts` sono scelte di prodotto, prive di validazione clinica.
- **Excel e CSV** esportano il periodo scelto. **Stampa vista / PDF** usa la stampa del browser. Apri i dettagli che desideri includere prima di stampare.

## Piani

Tutte le funzioni operative sono gratuite. In `web/src/model.ts`, `features` associa ciascuna funzione al piano minimo e `available` confronta il piano dell’utente. Per esempio, impostare `reports` su `plus` e `forecasts` su `pro` restringe i relativi comandi al livello scelto e ai livelli superiori. Il backup resta indipendente. L’AI è disattivata per tutti.

Per ora `currentPlan` vale sempre `free`. I controlli locali servono a configurare l’interfaccia. Prima di vendere accessi occorre verificare gli acquisti e i diritti di accesso tramite lo store o un servizio affidabile e autorizzare a parte le operazioni sul server. Non sono attivi pagamenti.

## Comporre un allenamento

In **Sport → Crea allenamento → Scegli esercizi** puoi filtrare per categoria e cercare in italiano o in inglese. Ad esempio, seleziona Yoga e cerca “apertura petto” oppure “chest opening”. Seleziona le posizioni che vuoi, cambia categoria per aggiungere altri esercizi e conferma con **Aggiungi alla scheda**. I numeri indicano l'ordine di selezione. Usa la matita per cambiare serie, ripetizioni o tempi prima di salvare.

In **Libreria esercizi** puoi avviare un esercizio singolo o salvarne una variante personale. **Dalla libreria** aggiunge esercizi a una scheda esistente. **Solo per oggi** modifica la sessione in corso. Anche **Già fatto oggi** propone esercizi dal catalogo durante la ricerca.

Il catalogo locale iniziale comprende 100 esercizi in 18 categorie. Alcuni esercizi compaiono in più categorie. Le voci di fisioterapia e riabilitazione sono segnaposto per il piano del professionista, senza dosi o stime predefinite.

## Stima delle calorie attive

Registra il peso in **Progressi → Corpo**. Per la scheda si usa l'ultima misura disponibile fino a oggi. Per il diario sportivo si usa quella più recente entro il giorno della sessione. Puoi controllare la stima di ogni esercizio, il totale della scheda e il dettaglio della sessione in agenda o nel diario sportivo.

Per gli esercizi a tempo conta la durata attiva di ciascuna serie. Per quelli a ripetizioni il tempo è stimato moltiplicando le ripetizioni per i secondi per ripetizione. Correggi il ritmo nella scheda o in **Serie e sensazioni** per la singola sessione. Per esempio, 3 serie da 10 ripetizioni a 3 secondi corrispondono a 90 secondi di lavoro attivo. Gli eventuali dati delle singole serie hanno precedenza sul programma.

La stima in kcal usa `(MET − 1) × 3,5 × peso in kg × minuti attivi / 200`. Si sottrae 1 MET per il dispendio a riposo. Si escludono preparazione, pause e recuperi. Il carico sollevato non viene sommato al peso corporeo. La stima viene sospesa se il tempo attivo supera la durata registrata. Un totale parziale indica quanti esercizi sono inclusi. Le calorie stimate non modificano il diario alimentare.

Il riferimento per l'intensità è il [2024 Adult Compendium of Physical Activities](https://pacompendium.com/), sezioni [Conditioning Exercise](https://pacompendium.com/conditioning-exercise/), [Sports](https://pacompendium.com/sports/), [Winter Activities](https://pacompendium.com/winter-activities/), [Water Activities](https://pacompendium.com/water-activities/), [Running](https://pacompendium.com/running/), [Walking](https://pacompendium.com/walking/) e [Bicycling](https://pacompendium.com/bicycling/). L'associazione tra attività ed esercizi specifici è una scelta dell'app. Il MET è un valore medio indicativo per adulti e la precisione è limitata soprattutto per serie brevi, esercizi di forza e sforzi intermittenti. Puoi modificare o cancellare il MET sotto **Stima calorie attive**.
