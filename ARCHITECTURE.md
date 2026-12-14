# Architettura

La UI React e TypeScript usa Vite con percorsi relativi. Il componente principale gestisce navigazione, persistenza e giorno selezionato. Home, Sport, Nutrition, Progress e Profile leggono lo stesso stato tramite il contesto di ui.tsx. La funzione translator usa le stringhe italiane e inglesi affiancate e accetta un dizionario indicizzato dalle stringhe inglesi. Per una nuova lingua aggiorna anche lo schema del profilo e il selettore.

La PWA conserva risorse statiche versionate, anche i moduli caricati su richiesta. Il service worker intercetta solo i file inclusi nella build. Le richieste cloud e di ricerca non entrano nella cache. Il timer usa il tempo monotono, Web Audio e il blocco schermo dove disponibile. Il sistema operativo può sospendere i timer o l’audio a schermo bloccato. ZXing elabora in locale le immagini della fotocamera e consente l’inserimento manuale.

## Account opzionale su Supabase

1. Prepara un progetto dedicato. Per utenti UE valuta una regione UE, i termini del servizio e gli obblighi sul trattamento di dati personali. Esegui supabase/setup.sql una volta nel progetto nuovo e verifica le policy con due utenti di prova.
2. Abilita l’accesso email senza password. Configura i template di conferma e accesso per mostrare il codice `{{ .Token }}`. Verifica consegna SMTP e limiti di richiesta prima di aprire le registrazioni.
3. Copia web/.env.example in web/.env.local. Imposta VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY con URL e chiave pubblicabile o anon. Le variabili VITE sono visibili a chiunque. Non inserire mai chiavi segrete o service_role. Rigenera con npm run pages.
4. In Profilo richiedi il codice, accedi e inserisci una passphrase di almeno 12 caratteri. Salva una copia. Da un secondo dispositivo entra con la stessa email e usa la stessa passphrase per ripristinarla. Scarica la versione più recente prima di modificare su un altro dispositivo. La sincronizzazione manuale trasferisce copie complete e non fonde modifiche simultanee.

La sessione di accesso resta in memoria fino al logout o al ricaricamento. Prima dell’invio ogni copia viene cifrata nel browser con AES-256-GCM, un IV casuale di 96 bit e una chiave derivata con PBKDF2-SHA256, 600.000 iterazioni e sale casuale. Il servizio conserva email, identificativo, orari, revisioni e testo cifrato. La passphrase non è recuperabile. Ogni utente vede solo le sue righe. Le ultime cinque versioni sono conservate, ciascuna fino a 8 milioni di caratteri cifrati. Un numero di revisione duplicato interrompe il salvataggio. Si possono eliminare le copie senza cancellare i dati locali o l’account.

## Store

Capacitor 8 legge dist da capacitor.config.ts. Il service worker non viene registrato nel contenitore nativo. Per una piattaforma di prova installa il pacchetto della stessa versione di Capacitor, esegui npm run build, quindi npx cap add android oppure npx cap add ios e npx cap sync. Verifica application ID, permessi fotocamera, esportazione file, audio e comportamento in background su dispositivi reali. Per iOS occorrono macOS e Xcode. Non sono inclusi certificati o pacchetti firmati.

## Costi e privacy

La versione senza cloud non richiede abbonamenti. Prima di attivare un ambiente pubblico verifica i limiti correnti di hosting, traffico, email e archivio, imposta avvisi sul budget di 20–30 € al mese e prepara informativa, gestione consenso e cancellazione account. Per i dati personali preferisci un’origine HTTPS dedicata. I percorsi diversi dello stesso dominio GitHub Pages condividono l’origine e quindi l’archivio del browser. Il passaggio di dominio richiede esportazione e ripristino. Nessun servizio AI o pagamento è attivo.
