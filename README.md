This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Roxel setup

1. `yarn install` (or `npm install`)
2. Copy `.example.env` to `.env.local` and fill it in:
   - `DATABASE_URL`: a [Neon](https://neon.tech) Postgres connection string. The app uses Neon's HTTP driver, so an ordinary Postgres server won't work.
   - `AUTH_SECRET`: a long random string, for example from `npx auth secret`
   - `NEXTAUTH_URL`: the site address, for example `http://localhost:3000`
   - `AUTH_TRUST_HOST=true`: only when you run `npm start` somewhere other than Vercel
3. `npm run db:setup` creates the tables and demo data. It is safe to run again.
4. `npm run dev`, then sign up on the site.
5. `npm run db:admin -- yourname` gives that account access to `/admin`.

Rox is demo currency. It has no cash value and no link to Roblox or Robux.

## Studio, games and apps

- **Studio**: Create → Open in Studio. Places are built from parts and Lua scripts, using the usual service names. Everything runs in the player's browser, so games are single-player. An experience without a place plays a built-in game for its genre.
- **Discord uploads**: the bot's `/roxelitem` command posts to `/api/items`. Set the same `ROXEL_API_KEY` (20 or more random characters) on this site and on the bot.
- **Apps**: see `apps/README.md`.
