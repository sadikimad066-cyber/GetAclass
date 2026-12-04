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
| Étudiant | etudiant@getaclass.test | Etudiant#2fbd1b |
| Enseignant | enseignant@getaclass.test | Enseignant#2026 |

## Emploi du temps des salles

Le catalogue contient les salles 101 à 127 et 201 à 227 du bâtiment B. Les quatre salles CC sont réservées aux travaux pratiques. Les salles du bâtiment D restent à recenser.

Les enseignants peuvent réserver la plage complète de 09:00 à 12:15 ou de 14:00 à 17:15. Ils peuvent aussi choisir un créneau d’une heure dans ces plages, avec un départ tous les quarts d’heure.
Les créneaux de soirée durent deux heures et commencent à 17:30, 19:30, 21:30 ou 23:30. Les étudiants utilisent uniquement ces créneaux. Celui de 23:30 se termine à 01:30 le lendemain.

Renseignez les plages officielles dans `src/models/roomSchedule.json`. Chaque entrée contient `roomId` (par exemple `b101`),
`date` (AAAA-MM-JJ), `start` et `end` (HH:MM), ainsi que `type` (`available`, `class` ou `exam`).
Si l’heure de fin précède celle de début, la plage se termine le lendemain.
Tant que le fichier est vide, les salles du catalogue sont libres sur les créneaux proposés, sauf en cas de réservation existante.
Une fois l’emploi du temps renseigné, le créneau doit être entièrement couvert par une plage `available`. Un cours, un examen ou une réservation bloque tout créneau qui le chevauche. Redémarrez le serveur après une mise à jour.
