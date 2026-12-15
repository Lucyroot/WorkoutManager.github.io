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
