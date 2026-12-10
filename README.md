# FacePalm Game

An experimental (clicker) game for Android and Web.


This project encompasses virtually every area of ​​full-stack development: native Android development with Java, consuming and creating REST APIs, data persistence, authentication, relational databases, offline/online synchronization, and a web frontend that reuses the same backend. Beyond resulting in a far more compelling portfolio piece than a standard CRUD application, it demonstrates proficiency in device hardware integration by utilizing the smartphone's physical sensors as part of the gameplay.


## Tech used
- Android (Java)
- Spring Boot
- PostgreSQL
- HTML
- CSS
- JavaScript

## Play

[**Jogar a versão web**](https://diogo-speck.github.io/facepalm/web/) · [**Baixar a release v1.0**](https://github.com/diogo-speck/facepalm/releases/tag/v1.0)

The web version is published and playable in the browser, on mobile and desktop: tap (+1), shake (+5) and facepalm (+10), shop, missions, achievements and themes. Release v1.0 (2026-12-09) also ships a zip with the complete game to play offline.

## Structure

android/
backend/
web/
docs/

## Roadmap

- [x] Initial structure
- [x] Click system — web: tap +1, shake +5, facepalm +10
- [x] Sensors — web: accelerometer, proximity sensor, camera and hover zone
- [x] Shop — web: 6 items, rebalanced
- [x] Missions and achievements — web: 4 daily missions, 21 achievements
- [x] Themes — web: 6 themes
- [x] Local ranking — web: local ranking with 10 milestones
- [ ] API — backend Spring Boot + PostgreSQL (contract in `backend/API.md`)
- [ ] Leaderboard — global, via `GET /ranking` when the backend exists
- [ ] Native Android app — in development