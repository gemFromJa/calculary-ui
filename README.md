
# Calculary (Next.js) — Self-host on a VPS

This Next.js app serves:
- Landing page: `/`
- App: `/app`

## VPS Setup (Node 20+)

1) Install Node.js **20+** on your VPS (and make sure `node -v` shows 20+)

2) Install deps

```bash
npm install
````

- Configure `NEXT_PUBLIC_API_URL` to point to `Calculary` python backend via `.env`

3. Build

```bash
npm run build
```

4. Run

```bash
npm start
```

### Run on a custom port

```bash
npm start -- --port <PORT>
```

Example:

```bash
npm start -- --port 8080
```

Now visit:

* `http://<server-ip>:<PORT>/` (landing)
* `http://<server-ip>:<PORT>/app` (app)

