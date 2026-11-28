# GetAclass

Room reservation app for students and teachers. **Coming soon.**

## Run
```
npm install
npm start
```
Then open http://localhost:3000

## Structure (MVC)
```
src/
  app.js              Express entry point
  models/             M - User, Room, Reservation (data + data access)
  views/              V - EJS pages (login, rooms, availability, reserve, my reservations, profile)
  controllers/        C - receive requests, call services
  routes/             URL -> controller mapping
  services/           Business rules (reservation service)
    strategies/       Strategy pattern - booking policy per role
    observers/        Observer pattern - reactions to reservation events
  realtime/           Singleton WebSocket manager
public/               CSS and browser JS
```
## Test accounts (temporary, no database yet)
Open http://localhost:3000/login

| Role | Email | Password |
|---|---|---|
| Étudiant | etudiant@getaclass.test | Etudiant#2026 |
| Enseignant | enseignant@getaclass.test | Enseignant#2026 |

## Emploi du temps des salles

Le catalogue contient le b?timent B avec les salles 101 ? 127, 201 ? 227 et les quatre salles CC d?di?es aux travaux pratiques.
Le b?timent D attend le recensement de ses salles. Le r?glement ?tudiant autorise les cr?neaux compris entre 17 h et 2 h le lendemain, en heure locale.

Renseignez les plages officielles dans `src/models/roomSchedule.json`. Chaque entr?e contient `roomId` (par exemple `b101`),
`date` (AAAA-MM-JJ), `start` et `end` (HH:MM), ainsi que `type` (`available`, `class` ou `exam`).
Si l?heure de fin pr?c?de celle de d?but, la plage se termine le lendemain.
Une recherche d?une heure doit ?tre enti?rement couverte par une plage `available`. Un cours, un examen ou une r?servation d?j? enregistr?e bloque tout cr?neau qui le chevauche.
Le fichier reste vide jusqu?? la r?ception de l?emploi du temps officiel. Red?marrez le serveur apr?s une mise ? jour.
