# Exportkontroll

- Separat kopia; den ursprungliga appen, databasen och anslutningarna har inte ändrats.
- Företagsreferenser, originaldomäner, ursprungliga projektidentifierare och lagringslänkar: inga träffar i den granskade exporten.
- Inga nyckelvärden, JWT-token eller privata nycklar i den granskade exporten. `.env.example` innehåller enbart tomma värden.
- Inga originalmedia, dokument, workbook-rader eller ordagranna affärsplanstexter. Alla mediepekare är tomma eller lokala neutrala bildplatshållare.
- 61 historiska data-/schemaläggningssatser uteslutna; exportens migrationer innehåller inga fristående INSERT/UPDATE/DELETE/SELECT-satser. Funktionskropparnas normala arbetslogik behålls.
- SQL-parser kontrollerade samtliga migrationer: 89 tabeller, 330 policydefinitioner och 170 funktionsdefinitioner. SQL har inte körts på en ny databas.
- Beroenden installerade i den separata kopian med låsfil och utan installationsskript.
- 15 utvalda tester godkända: årsprocess, riskhantering och tomt företagsunderlag.
- Lokal startsida öppnar installationsinformationen utan databasnycklar, utan sidfel och utan externa nätverksanrop.
- Slutlig fristående byggnad godkänd utan företagets miljövariabler eller nycklar; se README för driftkrav och preview-kommandots begränsning.

## Kvar att konfigurera i en ny installation
Egen databas/auth/lagring, grunddata, konton och behörigheter; egna API-adaptrar och eventuella schemalagda jobb. AI-endpoints är icke fungerande reservadresser och kräver anpassning. Ingen inloggad affärsprocess, ny databasinstallation, extern integration eller produktionsdriftsättning har verifierats.

Detta är en kontrollerad källkodsexport, inte en utfästelse om att en helt ny driftinstallation fungerar utan konfiguration eller en fullständig säkerhetsrevision.
