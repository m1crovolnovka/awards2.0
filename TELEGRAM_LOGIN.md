# Telegram Login (как на core.telegram.org/bots/telegram-login)

Используется **новая** библиотека:

```html
<script async src="https://oauth.telegram.org/js/telegram-login.js?6"
  data-client-id="YOUR_CLIENT_ID"
  data-onauth="onTelegramOidcAuth(data)"
  data-request-access="write"></script>
<button class="tg-auth-button">Sign In with Telegram</button>
```

Бэкенд проверяет `id_token` через JWKS: `https://oauth.telegram.org/.well-known/jwks.json`.

## Настройка в BotFather (обязательно)

1. Создайте бота (`/newbot`), если ещё нет  
2. Откройте **@BotFather mini app** → выберите бота → **Login Widget**  
3. Нажмите **Switch to OpenID Connect Login** (без этого новая кнопка на сайте не работает).  
4. **Allowed URLs** — добавьте **точный** адрес фронта, без слэша в конце, например:
   - `https://frontend-eight-eosin-65.vercel.app`
5. **Advanced → signing algorithm**: оставьте **RS256** (или ES256).  
   Не используйте **EdDSA** / **ES256K** — в таких токенах нет поля `id`, сервер вернёт **401**.  
6. Скопируйте **Client ID** (это число, обычно совпадает с id бота в токене — `9209156418` у `groupAwardsbot`).

## Env на Render

```text
TELEGRAM_CLIENT_ID=<Client ID из BotFather Login Widget>
TELEGRAM_BOT_TOKEN=<токен бота>
TELEGRAM_BOT_USERNAME=<username бота без @>
CORS_ORIGINS=https://frontend-eight-eosin-65.vercel.app
```

**Обязательно** задайте `TELEGRAM_CLIENT_ID` — это Client ID из BotFather → Login Widget.  
Он **часто не совпадает** с числом в начале `TELEGRAM_BOT_TOKEN`; без правильного Client ID будет **401** при входе.

## После настройки

1. Redeploy backend (Render)  
2. Redeploy frontend (Vercel)  
3. На сайте появится кнопка **Sign In with Telegram**

> Важно: для popup-логина на Vercel выставлен заголовок  
> `Cross-Origin-Opener-Policy: same-origin-allow-popups` (иначе Telegram Login ломается).
