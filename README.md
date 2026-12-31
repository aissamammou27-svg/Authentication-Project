# Authentication Project

Orbit is a MERN authentication demo. React Router provides registration, login and an account page. Axios sends JSON to Express, which uses Mongoose, bcryptjs and signed JWTs.

![Registration page](docs/register.png)

## Run locally

Use Node.js 24 and a running local MongoDB server, or an Atlas database.

```sh
npm ci
npm run setup
npm run build
npm start
```

The setup script creates a private root `.env` with a random signing secret, local MongoDB URI, port 3000 and the allowed Vite origin. It preserves an existing file. For Atlas, set `MONGO_URI` privately before starting. See [.env.example](.env.example) for the keys. Do not put the JWT secret in frontend variables.

Open [Register](http://localhost:3000/register), create an account, then [sign in](http://localhost:3000/login). Reload the account page to check session restoration. Sign out to remove the token and return to login. For frontend development run `npm run dev` in a second terminal while Express runs on port 3000.

## API

| Request | Input | Result |
| --- | --- | --- |
| POST /api/auth/register | name, email, password | 201 with id, name and email. Duplicate emails return 409. |
| POST /api/auth/login | email, password | 200 with token and public profile. Incorrect credentials return 400. |
| GET /api/auth/me | Authorization header with Bearer token | 200 with profile or 401 for a missing or expired session. |

The [User model](backend/User.js) hides the password hash from ordinary queries. [The API](backend/app.js) signs tokens for 15 minutes and verifies them before reading the current profile. The [React forms](src/Auth.jsx) display feedback and save the login token in localStorage as requested.

## AI-assisted security review

The review used the [original backend](https://github.com/aissamammou27-svg/Authentication-Project/tree/49bd342/backend) after seven tests passed. [View the review screenshot](docs/ai-review.png), captured from a formatted excerpt of the prompt and response with selected source lines.

| Area | Observation |
| --- | --- |
| Password storage | Registration hashes passwords with bcrypt at cost 12. The public response explicitly selects id, name and email. |
| Validation | The original check allowed one-character and oversized passwords. |
| Secrets | The private environment file is ignored. Tokens contain no passwords or signing secrets. |
| CORS | The allowed origin is configured explicitly. Use the exact frontend origin for a separate deployment. |
| Errors | Login returns the same message for unknown accounts and wrong passwords. Unexpected errors omit database details. |

### Changes after review

Registration originally accepted any nonblank password, so I required at least 15 characters after trimming outer whitespace for the length check and capped both routes at 72 UTF-8 bytes to prevent bcrypt truncation. Neither route limited repeated attempts, so I added a shared limit of 20 requests per IP every 15 minutes with HTTP 429 responses. I also added a dummy bcrypt comparison for unknown emails to reduce timing differences between failed logins.

### Limits of the demo

JavaScript can read a localStorage token, so a script injection could expose it. Sign-out clears the browser token, but an already issued token remains valid until expiration. The rate limiter stores counters in one process. For deployment across replicas use shared counters, configure trusted proxies for your host and require HTTPS.

Review references include the OWASP guides on [password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) and [browser storage](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html).

## Verification

Run `npm test` for nine integration tests against an isolated temporary MongoDB server. The first run downloads the MongoDB binary. Tests cover hashing, duplicate registration, incorrect credentials, JWT verification and expiry, input validation, CORS, password bounds and rate limiting.

Browser checks also covered registration, duplicate email feedback, unsuccessful and successful login, profile reload, sign-out, protected navigation and mobile form layouts.
