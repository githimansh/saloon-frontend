# saloon-frontend

React 19 and Vite frontend for Salon ERP. Includes appointments, inventory, billing, payments and performance reports.

## Local development

Use Node.js 22.19 and start the [Spring Boot backend](https://github.com/githimansh/saloon-backend) on port 8080.

```sh
npm ci
npm run dev
```

Open http://localhost:5173. The development server proxies /api to the backend. See .env.example for configuration.

## Checks and release

Run `npm run lint`, `npm run coverage` and `npm run build`. Use only disposable local data for the QA scripts. For Vercel set VITE_API_BASE_URL to the backend HTTPS URL including /api/v1 and allow the exact frontend origin on the server. Keep secrets out of browser configuration. The output directory is dist.
