# Workout Manager

App web installabile per gestire allenamenti, alimentazione e progressi in italiano e inglese. Funziona in locale, anche senza account. Tutti gli strumenti disponibili sono gratuiti. Nessun annuncio o tracciamento pubblicitario.

## Prova in pochi minuti

1. Apri **Sport → Organizza**, crea una categoria e, se serve, un programma. Puoi anche scegliere subito **Crea allenamento** o **Usa modello**.
2. Espandi la scheda. Scegli per ogni esercizio **A tempo**, **A ripetizioni** o **Libero**. Solo la prima modalità richiede preparazione, durata e recupero in secondi. Nelle altre confermi ogni serie a mano. Con **Pianifica** scegli il giorno.
3. In **Alimentazione** aggiungi un alimento a un pasto. Cerca anche in inglese. Con **Nuova ricetta** indica gli ingredienti e l’eventuale peso finale dopo la cottura. Le quantità del diario sono in grammi. Registra l’acqua in millilitri.
4. In **Progressi** controlla le sessioni completate e registra peso e girovita. La data in alto cambia il giorno e la settimana visualizzati. Una sessione cronometrata conclusa viene registrata nella data effettiva di completamento.
5. In **Profilo** cambia lingua e tema, imposta gli obiettivi e scarica una copia completa. I valori iniziali sono esempi. La stima Mifflin–St Jeor riguarda il mantenimento negli adulti, con fattori di attività da 1,2 a 1,9. Verifica gli obiettivi con un professionista quando opportuno.

## Pianificare gli allenamenti

Con **Sport → Pianificazione → Nuova routine settimanale** scegli cosa ripetere e in quali giorni. Aggiungi più routine per comporre la settimana. Con **Sospendi giorno** o **Sospendi settimana** metti in pausa tutte le ricorrenze delle date selezionate, a partire da oggi. I piani singoli e lo storico restano visibili. Puoi riattivare una data o tutti i giorni della settimana, anche se erano già sospesi singolarmente. La routine riparte automaticamente alla prossima data attiva.

Per le altre frequenze apri **Sport → Pianificazione → Nuovo piano**. Puoi anche espandere una scheda e premere **Pianifica**. Per fare braccia ogni martedì, scegli **Categoria → Braccia**, imposta **Ogni settimana**, lascia selezionato solo il martedì e salva. La data di inizio è il primo giorno ammesso. La data finale è facoltativa e inclusa.

- Con **Decido io** scegli dalla Home o dal calendario, anche in anticipo. **Cambia** vale solo per la data selezionata. Le categorie includono anche le schede dei relativi programmi.
- **Casuale** mantiene il suggerimento per la giornata a parità di alternative. **Rotazione** dà precedenza alle schede mai completate e poi a quella svolta meno di recente.
- **Scelta personalizzata** combina più schede e attività libere, ad esempio un circuito, nuoto e bici. Ogni piano rappresenta una scelta. Per svolgere più attività nello stesso giorno crea più piani.
- Le date future mostrano i piani. Oggi puoi avviare una scheda o registrare un’attività. Il passato mostra solo le sessioni effettivamente svolte.
- Dal menu **⋯** puoi modificare, spostare o saltare una data, oppure intervenire sulla serie. La modifica della serie conserva le eccezioni esplicite. Eliminando la serie elimini anche le date spostate, mantenendo lo storico.
- Le settimane iniziano di lunedì. Per le ricorrenze mensili il giorno 31 diventa l’ultimo giorno disponibile nei mesi più corti. Con **Personalizzata** puoi impostare intervalli da 1 a 52 giorni, settimane o mesi.

## Installazione e dati

Dopo il primo caricamento online della build di produzione, il service worker conserva app e catalogo nella cache. Usa il comando di installazione del browser o **Condividi → Aggiungi alla schermata Home** su Safari. Chiudi tutte le finestre dell’app e riapri per attivare un aggiornamento già scaricato.

L’archivio è specifico per origine e profilo del browser. Un’anteprima su un dominio diverso parte vuota. Sul sito originale la prima apertura importa le schede da localStorage senza modificarle. Un archivio anomalo offre il download dell’originale e il recupero delle schede valide. In caso di conflitto tra schede del browser, esporta i dati prima di ricaricare.

- **Sport → Esporta allenamenti** produce un array compatibile con la prima versione. L’importazione aggiunge le schede e può creare duplicati.
- **Profilo → Backup completo** include anche gruppi, storico, alimenti e impostazioni. Il ripristino sostituisce i dati dopo conferma e richiede al browser il download della copia precedente. Conserva i file JSON in un luogo privato. Non sono cifrati.
- L’account è facoltativo. La configurazione predefinita usa esclusivamente l’archivio del dispositivo. Per le copie cloud cifrate consulta [la guida tecnica](ARCHITECTURE.md).

## Sviluppo

Usa Node 24 e npm. La cartella sorgente è `web/`.

```sh
npm ci
npm run dev
npm run pages
npm test
npx playwright install chromium
npm run test:e2e
```

Con Chromium già installato puoi impostare `CHROMIUM_PATH` al percorso del binario. Playwright avvia automaticamente la build di produzione sulla porta 4173. Esegui `npm run build` prima dei test se non hai eseguito `npm run pages`.

## Pubblicazione

GitHub Pages serve la radice di main. `npm run pages` controlla TypeScript, prepara dist e aggiorna i file elencati in scripts/pages-files.json. Includi questi file nello stesso rilascio del sorgente. Controlla l’anteprima e i test prima del merge. Gli URL relativi consentono la pubblicazione sotto /WorkoutManager.github.io/. La versione precedente alla migrazione è nel commit 73b0c0b. Un ritorno al vecchio codice usa il vecchio archivio e non include le modifiche successive in IndexedDB.

## Fonti

- [USDA FoodData Central, SR Legacy 2018](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip), pubblico dominio. Il catalogo riporta 7.793 voci con tutti e quattro i nutrienti. Ogni riga in web/public/foods.json contiene NDB, descrizione originale, kcal, proteine, carboidrati totali incluse fibre e grassi per 100 g. Le etichette italiane per gli alimenti comuni sono in catalog.ts.
- [Open Food Facts](https://world.openfoodfacts.org/data), dati dei prodotti sotto [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). Solo su richiesta viene inviato il codice di un prodotto. Il servizio vede anche l’indirizzo IP. Nessuna foto viene caricata. Verifica i valori con l’etichetta, in particolare per i liquidi. Senza rete puoi associare il codice a un alimento inserito manualmente.
- Manrope è incluso localmente con licenza SIL OFL. Le altre attribuzioni sono in THIRD-PARTY.txt.

[VISION](VISION.md) · [Funzionalità](FEATURES.md) · [Modello dati](DATABASE.md) · [Prossimi passi](ROADMAP.md)
