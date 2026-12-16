# Archivio versione 2

IndexedDB usa il database workout-manager-v2, store snapshots, chiave current. Ogni salvataggio confronta la revisione con quella appena letta nella stessa transazione. Una seconda finestra con revisione superata mostra un avviso e permette di esportare la propria copia.

Lo schema Zod in web/src/model.ts definisce il formato del backup completo. Le date del diario sono giorni locali in formato AAAA-MM-GG. Le durate sono in secondi.

| Campo | Relazioni e unità |
| --- | --- |
| profile | Nome, lingua, tema, obiettivi per kcal, macro in grammi, acqua in ml e sessioni per settimana |
| categories, programs | Ogni programma può avere una categoria. Eliminare un gruppo rimuove i collegamenti e conserva le schede |
| library | Esercizi indipendenti con ID e obiettivo facoltativo (focus). I backup precedenti partono con una libreria vuota. Schede e sessioni conservano copie. |
| workouts | Categoria diretta facoltativa, più ID di programma e lista ordinata di esercizi. cycles indica le serie |
| schedule | Regola con inizio, fine opzionale, frequenza, intervallo, giorni della settimana, destinazione, eccezioni e scelte per data |
| sessions | Nome, esercizi e carichi al completamento, durata in secondi (0 se omessa nella registrazione rapida), km e note. Le modifiche successive alla scheda non riscrivono lo storico |
| foods | Prodotti personali con eventuale codice, valori per 100 g, ingredienti e resa per le ricette |
| logs | Giorno, pasto, nome, grammi e copia dei valori per 100 g alla registrazione |
| drinks, measurements | Acqua in ml, peso in kg e girovita in cm. Una misura corporea per data nell’interfaccia |

Il backup esclude la revisione tecnica e le credenziali. Il catalogo USDA viene distribuito con l’app. Lo schema SQL dell’archivio cifrato facoltativo si trova in supabase/setup.sql.


## Ricorrenze

Il parser converte le vecchie voci con id, day e workout in regole singole. Le date vengono calcolate su richiesta. Ogni occorrenza è identificata dall’ID del piano e dalla data originaria. Una sessione completata salva questa chiave in slot e, per le schede, l’ID in workoutId. L’eliminazione della sessione rende nuovamente disponibile il piano se ancora valido. Gli avvii dalla raccolta vengono associati a una pianificazione esplicita o a un solo gruppo compatibile. Quando più gruppi sono compatibili, avvia dalla pianificazione per indicare quale completare.

La rotazione usa l’ID delle schede, con il nome come riferimento per le sessioni precedenti alla migrazione. Le attività libere sono riconosciute dal nome. Rimuovere una categoria, un programma o una scheda rimuove i relativi piani diretti. Una selezione mista mantiene le alternative ancora disponibili.

## Progressi

Le estensioni della versione 2 sono facoltative. Prima di tornare a una versione precedente, esportare un backup completo. Una vecchia versione potrebbe scartare i campi che non riconosce.

- `profile.personal` contiene data di nascita, sesso per la formula, altezza in cm, livello di attività, lavoro, esperienza, obiettivi e peso desiderato. Il peso misurato resta in `measurements`. Le altre circonferenze sono in cm e la massa grassa è in percentuale.
- `exercise.movement` identifica un movimento attraverso copie e modifiche. I dati precedenti e gli esercizi senza identificatore usano il nome normalizzato. Le omonimie possono unire varianti diverse. Le rinomine precedenti a questa versione non sono ricostruibili.
- `sessions[].exercises[].sets` conserva ripetizioni, kg, secondi e sforzo per singola serie. Quando mancano i dettagli si usano i valori della sessione ripetuti per il numero di serie. Correggere una sessione conserva la scheda originale.
- `effort`, `fatigue` ed `energy` sono autovalutazioni da 1 a 10. I gruppi muscolari si separano con la virgola. I parametri sportivi numerici salvano nome, valore e unità. I nomi con prefisso @ identificano i parametri predefiniti. Il grado di arrampicata è testo libero.
- Le statistiche si ricalcolano in locale. Gli obiettivi del profilo sono quelli attuali anche quando si osserva il passato. I report non sostituiscono il backup e contengono dati personali in chiaro.

## Abitudini e registrazione rapida

I backup precedenti si aprono con tre liste vuote. Il ripristino rifiuta abitudini sovrapposte per lo stesso pasto e giorno della settimana, stati duplicati per pasto e data e stime prive di porzioni.

- `mealHabits` conserva la modalità, il tipo di pasto, i giorni (lunedì 0, domenica 6) e una copia di nomi, porzioni e nutrienti. Una nuova regola sostituisce solo i giorni selezionati.
- `mealMarks` identifica una stima con le sue porzioni (`auto`), un pasto saltato (`skipped`) o cancellato (`cleared`). Registrare un pasto manualmente sostituisce lo stato relativo alla stessa data e allo stesso tipo di pasto. Cancellare l'ultima voce impedisce la ricomparsa della stima quel giorno.
- `ignoredHabits` memorizza le chiavi dei suggerimenti ignorati. Si possono azzerare da Gestisci abitudini.
- `logs` contiene solo alimenti registrati o confermati. Il campo facoltativo `batch` collega le porzioni confermate insieme per annullare l'operazione.
- `sessions[].markedDone` identifica una registrazione con Fatto. La durata resta a zero se non è stata misurata. La correzione della sessione rimuove il contrassegno.

## Catalogo e consumo energetico

Il catalogo bilingue in `web/src/movements.ts` usa chiavi stabili indipendenti dalla lingua. Ogni voce associa nomi, categorie, eventuali termini di ricerca, modalità di esecuzione e, se presente, il codice dell'attività di riferimento nel Compendium. Il modulo fa parte della cache offline e non richiede chiamate a servizi esterni.

Le copie usano `movement` con prefisso `catalog:` e mantengono il nome nella lingua scelta al momento dell'aggiunta. Le modifiche successive al catalogo non riscrivono le schede o lo storico. Le schede, le voci personali e le sessioni possono includere due campi facoltativi per esercizio.

- `met` è il valore di intensità dell'attività da 1 a 30.
- `secondsPerRep` è il ritmo stimato da 0,1 a 120 secondi per ripetizione.

I backup precedenti restano validi. Senza dati sufficienti l'esercizio resta fuori dalla stima. Le kcal sono ricalcolate localmente usando il peso e le serie disponibili. Il valore calcolato non viene salvato in `logs` o sottratto agli obiettivi alimentari.
