# Rodret — neutral source export

## Svenska
Rodret är ett verktyg för verksamhetsmål, planering, uppföljning och intern kontroll. Det här är en fristående **källkodsexport**, inte en kopia av en befintlig installation eller en färdig driftmiljö.

### Vad ingår?
- React/TanStack Start-källkod, gränssnitt, behörighetslogik och tester.
- SQL för databasstruktur, funktioner och åtkomstregler. Historiska dataändringar och automatisk schemaläggning har tagits bort.
- Valfri påhittad organisation i `db/seed.sql`.
- Redistribuerbara DejaVu-typsnitt med licens, neutrala bildplatshållare.

### Vad ingår inte?
Företagets data, affärsplan, måltexter, styrande dokument, enkäter, Excelunderlag, logotyper, filmer, poddar, bilder, licensierade originaltypsnitt, anslutningsvärden, nycklar, konton eller Git-historik. Mediepekare innehåller inga ursprungliga adresser. Externa kopplingar är inte aktiva.

### Starta lokalt
Kräver Bun och en aktuell Node-version.

```sh
bun install --frozen-lockfile --ignore-scripts
cp .env.example .env
bun run dev
```

Utan databasinställningar visas en installationsinformation på startsidan. För faktisk användning krävs **din egen** databas och inloggning. Fyll aldrig i en annan installations nycklar.

### Databas och användare
Applikationen förutsätter PostgreSQL med en kompatibel autentiserings- och lagringstjänst, rollerna `anon`, `authenticated`, `service_role`, samt funktioner som `auth.uid()`. En vanlig tom PostgreSQL-databas räcker inte utan dessa tjänster. Vissa funktioner förutsätter också `pg_cron` och `pg_net`.

Kör SQL-filerna i ordning, först `supabase/migrations/*.sql`, sedan `drizzle/migrations/*.sql`, på en **ny, separat databas**. Använd inte dessa sanerade migrationer på en befintlig produktionsdatabas. De är strukturfiler, inte ett databasbackup. Förbered lagringsbehållare enligt de inkluderade lagringsreglerna.

Kör vid behov `db/seed.sql`. Skapa därefter egna användarkonton via din autentiseringstjänst. Tilldela administratör och enhetstillhörighet genom en betrodd administrativ process; exporten skapar ingen administratör automatiskt och öppnar inte behörighetsregler för anonyma besökare. Lägg till egna verksamhetsår, perioder, målområden, dokument och annan grunddata innan ordinarie arbete.

### Egna kopplingar
- E-post och organisationsläsning använder generisk Microsoft Graph-kod, men inga tenant-id:n, avsändare eller nycklar medföljer. Kräver egna `MICROSOFT_*`-värden och separat granskad aktivering.
- Enkäten har generiska adapterplatser `SURVEY_API_URL`/`SURVEY_API_KEY`; dessa måste anpassas till din egen källa.
- AI-koden har kvar integrationspunkterna, men den tidigare tjänsteadressen är ersatt med den icke fungerande reservdomänen `example.invalid`. Anpassa tjänsteadress, modeller, headers och nycklar innan AI används. Att bara fylla i en nyckel räcker inte.
- Ställ in `APP_ORIGIN`/`VITE_APP_ORIGIN` och egna länkar innan mejl och delning aktiveras. Automatiska jobb och utskick måste konfigureras separat; ingen schemaläggning aktiveras av startdata.
- Microsoft-inloggning kräver egen aktiverad OAuth-provider och korrekta återvändningsadresser. Den använder inte den tidigare installationens inloggningskoppling.

### Bygga och driftsätta
`bun run build` producerar en serverless-byggnad under `.output`. Den tidigare Vite-preview-kommandot förväntar sig en annan serverutdatamapp och fungerar inte med denna byggkonfiguration; använd `bun run dev` för lokal granskning och konfigurera en kompatibel driftmiljö separat. Ingen produktionsdriftsättning har verifierats.

### Kontroller och begränsningar
Se `EXPORT-CHECKS.md` för genomförda kontroller. Ingen fullständig inloggad användning eller ny databasinstallation har verifierats: de kräver dina egna tjänster och konton. Bygg- och startkontroll är inte samma sak som en färdig driftinstallation.

Ingen licens för applikationens källkod tilldelas automatiskt. Bestäm rättigheter och licens innan ett offentligt repo skapas; tredjepartsbibliotek och typsnitt behåller sina egna licenser.

## English
This is a neutral **source-code export**, not a clone of an existing deployment. Organization records, embedded strategy text, documents, media, credentials, connection identifiers and repository history are excluded. Only synthetic organization rows are offered in `db/seed.sql`.

Use `bun install --frozen-lockfile --ignore-scripts`, copy `.env.example` to `.env`, then run `bun run dev`. The application shows setup information until your own database/authentication service is configured. For production use, provision your own compatible PostgreSQL/auth/storage environment, apply the schema-only SQL in the order described above, create your own accounts and explicitly grant roles/unit membership.

External APIs are not configured. Microsoft adapters need your own credentials; survey adapters require your own source; AI endpoints use a non-working reserved placeholder and require adapting endpoint, headers and models. Scheduled jobs and mail delivery require separate reviewed setup. Never apply these sanitized migration files to an existing production database.

The original deployment is unchanged. See `EXPORT-CHECKS.md` for verification scope. A successful build does not verify database installation, authenticated business workflows, OAuth or third-party integrations. Choose a source-code license only after confirming redistribution rights.
