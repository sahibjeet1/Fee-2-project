# Fee-2-project

## Run the website with MongoDB

The website's sign-up, login, table reservation, contact forms, and menu orders use the Express backend in `Backend/`. Successful sign-in shows an initials profile menu with a server-backed logout action. Menu orders are stored in MongoDB and shown on the orders page.

1. Install Node.js and start a local MongoDB server, or create a MongoDB Atlas database.
2. In `Backend/`, copy `.env.example` to `.env`. Set `MONGODB_URI` to your database connection string and replace `SESSION_SECRET` with a random secret of at least 32 characters.
3. From the `Backend/` directory, run `npm install` once and then `npm start`.
4. Open `http://localhost:3000/restaurant.html`.
5. View saved orders at `http://localhost:3000/orders.html`.

Passwords are stored as bcrypt hashes. Sign-in sessions, reservations, contact messages, and orders are stored in MongoDB. The orders page shows the latest 100 orders without sign-in. Do not commit the `.env` file.

## Deploy on Render

1. In Render, create a new Blueprint from this GitHub repository. Render will read `render.yaml` at the repository root.
2. Provide `MONGODB_URI` for a MongoDB Atlas database when prompted. Keep the URI private; Render generates `SESSION_SECRET` and sets `NODE_ENV=production`.
3. If using Atlas IP access lists, allow connections from your Render service. Then open `https://<your-render-service>.onrender.com/restaurant.html`.

The free web service may sleep when idle and take a little time to wake up.