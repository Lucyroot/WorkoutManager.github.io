# Archivio versione 2

IndexedDB usa il database workout-manager-v2, store snapshots, chiave current. Ogni salvataggio confronta la revisione con quella appena letta nella stessa transazione. Una seconda finestra con revisione superata mostra un avviso e permette di esportare la propria copia.

Lo schema Zod in web/src/model.ts definisce il formato del backup completo. Le date del diario sono giorni locali in formato AAAA-MM-GG. Le durate sono in secondi.

| Campo | Relazioni e unità |
| --- | --- |
| profile | Nome, lingua, tema, obiettivi per kcal, macro in grammi, acqua in ml e sessioni per settimana |
| categories, programs | Ogni programma può avere una categoria. Eliminare un gruppo rimuove i collegamenti e conserva le schede |
| workouts | Categoria diretta facoltativa, più ID di programma e lista ordinata di esercizi. cycles indica le serie |
| schedule | Giorno e ID della scheda. Il completamento di una voce pianificata la consuma |
| sessions | Nome, esercizi e carichi al completamento, durata, km e note. Le modifiche successive alla scheda non riscrivono lo storico |
| foods | Prodotti personali con eventuale codice, valori per 100 g, ingredienti e resa per le ricette |
| logs | Giorno, pasto, nome, grammi e copia dei valori per 100 g alla registrazione |
| drinks, measurements | Acqua in ml, peso in kg e girovita in cm. Una misura corporea per data nell’interfaccia |

Il backup esclude la revisione tecnica e le credenziali. Il catalogo USDA viene distribuito con l’app. Lo schema SQL dell’archivio cifrato facoltativo si trova in supabase/setup.sql.
