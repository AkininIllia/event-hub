# Event Hub — Багатоконтейнерний застосунок у Docker

Трисервісний застосунок пошуку та бронювання заходів (**Event Hub**), розгорнутий у трьох окремих Docker-контейнерах із сегментацією на дві користувацькі мережі `bridge` та взаємодією через внутрішній DNS Docker.

## Архітектура та сервіси

1. **`frontend` (`event-hub-frontend`)**
   - React + TypeScript (збірка через Vite) та сервер на Node.js (`server.js`, порт `80`).
   - Віддає статику фронтенду та проксує запити `/api/*` на `http://backend:4000`.
   - Підключений до мережі `frontend-net`, порт опубліковано на хост: `8080:80` (`http://localhost:8080`).

2. **`backend` (`event-hub-backend`)**
   - Сервіс API на Node.js (внутрішній порт `4000`, без публікації на хост).
   - Підключений одночасно до двох мереж: `frontend-net` (приймає запити від `frontend`) та `backend-analytics-net` (звертається до `analytics` за DNS-іменем `http://analytics:5000`).

3. **`analytics` (`event-hub-analytics`)**
   - Сервіс збору та видачі статистики подій на Node.js (внутрішній порт `5000`, без публікації на хост).
   - Підключений лише до мережі `backend-analytics-net`, повністю ізольований від `frontend` та зовнішнього доступу з хоста.

## Мережева схема

- `frontend-net` (`bridge`, `172.18.0.0/16`) — контейнери `frontend` та `backend`.
- `backend-analytics-net` (`bridge`, `172.19.0.0/16`) — контейнери `backend` та `analytics`.
- Прямого мережевого з'єднання між `frontend` і `analytics` немає.

## Команди для створення мереж, збірки та запуску

```powershell
# 1. Створення мереж
docker network create frontend-net
docker network create backend-analytics-net

# 2. Збірка образів
docker build -t event-hub-frontend .
docker build -t event-hub-backend ./backend
docker build -t event-hub-analytics ./analytics

# 3. Запуск контейнерів та підключення до мереж
docker run -d --name analytics --network backend-analytics-net event-hub-analytics
docker run -d --name backend --network backend-analytics-net event-hub-backend
docker network connect frontend-net backend
docker run -d --name frontend --network frontend-net -p 8080:80 event-hub-frontend

```

## Перевірки та експерименти

1. **Стан контейнерів і мереж (`docker ps`, `docker network ls`, `docker network inspect`)**
   - Усі три контейнери (`frontend`, `backend`, `analytics`) запущені (`Up`).
   - Мережа `frontend-net` (`172.18.0.0/16`) містить `frontend` і `backend`; мережа `backend-analytics-net` (`172.19.0.0/16`) містить `backend` і `analytics`. `frontend` і `analytics` не мають спільної мережі.
2. **Перевірка у браузері (`http://localhost:8080`)**
   - Завантажуються заходи, працює бронювання та відображається статистика аналітики (через `backend` до `analytics`).
3. **Зупинка та повторний запуск (`docker stop` / `docker start`)**
   - Після зупинки та повторного запуску контейнери піднімаються з тими самими мережевими налаштуваннями, і застосунок знову відкривається на `http://localhost:8080`.
4. **Відключення та підключення до мережі (`docker network disconnect` / `connect`)**
   - Після `docker network disconnect backend-analytics-net analytics` звернення до аналітики через `backend` перестає проходити; після `docker network connect backend-analytics-net analytics` зв'язок відновлюється.
5. **Перестворення контейнера та DNS Docker**
   - Після видалення й перестворення контейнера `backend` вбудований DNS Docker резолвить його за іменем `backend` без зміни конфігурації (`docker exec frontend node -e "require('dns').lookup('backend', console.log)"`).
6. **Внутрішні та опубліковані порти**
   - Назовні опублікований лише порт `8080` (`-p 8080:80` у `frontend`); порти `4000` (`backend`) і `5000` (`analytics`) відкриті лише всередині мереж Docker і не прокинуті на хост.