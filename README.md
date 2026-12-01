# Web Engineering Coding Playground Template

This repository is designed as the foundation for coding playgrounds in the Web Engineering course. It offers a structured space for experimenting with and mastering various web development technologies and practices. 
The project is based on [this](https://developer.mozilla.org/en-US/docs/Learn/Accessibility/Accessibility_troubleshooting) repository from MDN.

The project introduces a lot of code smells for you to tackle. 
**Let's get coding!**

## Submission Details and Deadlines
* Coding playgrounds are **individual** work
* Use this base template to create your project repository.
* Submit your repository link once.
* Each playground must be submitted via a new branch in that repository (last commit within deadline will be graded).
  * Naming conventions of branch: <code>playground-1</code>, <code>playground-2</code>, ...
* Each playground consists of 5 tasks, 1 point each. A task is complete only when both its implementation work and its theory question have been answered.

### Submission Deadlines
* [1st Playground](#1-js-playground): 14.09.2026
* [2nd Playground](#2-dependency--and-build-management-playground): 28.09.2026
* [3rd Playground](#3-migrate-to-a-frontend-framework): 04.10.2026
* [4th Playground] (#4-HTTP-API-Design-BFF): 13.11.2026
* [5th Playground] (#5-persistence-datamodelling): 20.11.2026
* other Playgrounds TBA by Thomas Berger

## Features

- Wonderful UI-design :heart_eyes:
- Loads bear data using [Wikipedia API](https://www.mediawiki.org/wiki/API:Main_page) :bear:
  - Original Wikipedia Page can be found [here](https://en.wikipedia.org/wiki/List_of_ursids)
- Worst JS coding practices :cold_sweat:
- No Build and Dependency Management at all :fire:


# Coding Playground Description

## 1. JS Playground
The provided base project template contains bad coding and templating practices and bugs for you to fix. Take a look into the component files and get a grasp of the inner workings of the provided project. The app should provide the requirements described below. Some are implemented poorly or do not work at all. 

### App Requirements
* On page load the app requests the Wikipedia API to extract bear information from Wikipedia's [list of ursids](https://en.wikipedia.org/wiki/List_of_ursids). The page then renders the provided image, the common name, the scientific name and it's range.
  * the bears should be ordered in the same order and number (no duplicates) as in the corresponding Wiki page.
  * if there is no image available, the app should show a placeholder image.
* Users are able to toggle the comment section.
* Users are able to leave their name and a comment (both should not be empty).
* Users are able to search the web page contents using a search query, whereby only the html contents with tag <code>article</code> should be highlighted.

### Tasks
Fix the application code and support them with short code examples where useful.

#### Task 1: Introduce ES modules

Split the code into separate script files and use ES modules (`import`/`export`). Choose module boundaries that separate concerns and avoid circular dependencies.

**Theory question:** How does an ES module differ from a classic script with respect to scope, strict mode, loading, and bindings? Explain why the module boundaries you chose make the application easier to maintain.

#### Task 2: Correct the application behavior

Fix the semantic and functional issues according to the app requirements. Use appropriate DOM queries and event handling, and ensure the bear list has the same order and number of entries as the source page.

**Theory question:** Describe event propagation (capturing, target, and bubbling). Where could event delegation be useful in this application, and what trade-off would it introduce?

#### Task 3: Make failures explicit

Add error handling with `try`/`catch` and show useful, user-facing error messages. Check whether each image can be loaded and render a placeholder when it cannot. Do not represent a failed request as valid empty data.

**Theory question:** How do synchronous exceptions and rejected promises travel through this application? Explain where errors should be caught and why catching every error at its source can make failures harder to diagnose.

#### Task 4: Refactor asynchronous control flow

Replace promise callback chains with `async`/`await` and refactor suitable callbacks to arrow functions. Run independent asynchronous operations concurrently where doing so is safe.

**Theory question:** Explain the relationship between `async`/`await`, promises, the microtask queue, and the browser event loop. Also explain why an arrow function is not always an interchangeable replacement for a regular function, particularly regarding `this`.

#### Task 5: Remove remaining code smells

Find and eliminate the remaining bad coding practices. Consider scope, accidental globals, mutation and shared references, function responsibilities, naming, duplication, and DOM update patterns. Document each relevant finding, why it is problematic, and how you fixed it below.

**Theory question:** Select one of your refactorings and explain how JavaScript scope, closures, references, or prototypes caused the original risk. State how you verified that your refactoring preserved behavior.

> **What bad coding practices did you find? Why is it a bad practice and how did you fix it?**
> 
> _Present your findings here..._
>
> ```js
> console.log('Make use of markdown codesnippets to show and explain good/bad practices!')
> ```


## 2. Dependency- and Build Management Playground
Build the application with ``npm`` and a build and a dependency management tool of your choice (e.g. [Vite](https://vitejs.dev/), [Webpack](https://webpack.js.org/), or others). 

### Tasks

#### Task 1: Establish the build

Set up the project with `npm` and a build tool of your choice (for example, Vite or Webpack). Keep source files separate from generated distribution files and commit the package-manager lockfile.

**Theory question:** Distinguish source, build, distribution, and deployment. What does your build tool do in development and in a production build, and why is the lockfile important for reproducibility?

#### Task 2: Migrate to TypeScript

Use TypeScript as the primary development language and adapt the source files and configuration accordingly. Enable strict checking, model the application's domain data, and validate data received from external APIs before treating it as a typed value.

**Theory question:** TypeScript uses structural typing and erases types during compilation. Explain both concepts and why a compile-time type alone cannot guarantee the shape of a Wikipedia API response at runtime.

#### Task 3: Add static analysis and formatting

Configure ESLint and Prettier using the rulesets below. Resolve all reported errors in the application code and avoid disabling rules without a written justification.

**Theory question:** What different problems do a linter, a formatter, and the TypeScript compiler detect? Give one concrete example for each from this project.

#### Task 4: Provide a consistent command interface

Define the following tasks within `npm scripts`:

  * `dev`: starts the development server.
  * `build`: runs the typescript compiler and bundles your application - bundling depends on your chosen build tool (e.g. Vite, Webpack) but typically bundles multiple files into one, applies optimizations like minification and obfuscation and outputs final results to a `dist` or `build` directory.
  * `lint`: runs ESLint on all  `.js` and `.ts` files in your projects `/src` directory.
  * `lint:fix`: runs and also fixes all issues found by ESLint.
  * `format`: formats all `.js` and `.ts` files in your projects `/src` directory.
  * `format:check`: checks if the files in the `/src` directory are formatted according to Prettier's rules.

The `build`, `lint`, and `format:check` commands must exit with a non-zero status when their checks fail.

**Theory question:** Why are stable, composable commands such as these useful as an interface for developers and CI? Explain idempotence and identify which of your scripts should be idempotent.

#### Task 5: Enforce quality before integration

Configure a pre-commit hook that checks staged code using [husky](https://typicode.github.io/husky/) and [lint-staged](https://github.com/lint-staged/lint-staged). Configure a continuous-integration workflow that installs dependencies from the lockfile and runs the non-mutating build, type, lint, and formatting checks for every push or pull request.

**Theory question:** Compare a local pre-commit hook with a CI quality gate. Why is CI still necessary when hooks are configured, and why should CI use non-mutating checks rather than automatically rewriting source files?


**ESLint Configurations**

Use ESLint configs [standard-with-typescript](https://www.npmjs.com/package/eslint-config-standard-with-typescript) and [TypeScript ESLint Plugin](https://www.npmjs.com/package/@typescript-eslint/eslint-plugin).
Your `.eslintrc` file should have the following extensions:
```.eslintrc.yml
...
extends:
  - standard-with-typescript
  - plugin:@typescript-eslint/recommended
  - plugin:prettier/recommended
  - prettier
...
```
 
**Prettier Configurations**

Apply the following ruleset for Prettier:
``` .prettierrc
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "es5",
  "tabWidth": 2,
  "printWidth": 80
}
```

## 3. Migrate to a Frontend Framework
In this playground you will migrate your application to React with TypeScript while retaining the build and quality pipeline from Playground 2.

### Tasks

#### Task 1: Establish the React application

Add React (or another framework of your choice) to the existing Vite and TypeScript project and migrate the page entry point to a React root. Preserve the build, linting, formatting, and CI setup from Playground 2, adapting scripts and configuration where necessary.

**Theory question:** Contrast imperative DOM updates with React's declarative model. What happens during React's render, reconciliation, and commit phases, and why should code outside React not modify DOM nodes owned by the React root? If you chose not to use React, answer the same questions in the context of your chosen framework.

#### Task 2: Design the component tree

Decompose the interface into components organised by feature. Use props where appropriate, keep rendering pure, and render bear collections with stable keys.

**Theory question:** Explain how component boundaries and typed props act as contracts. What makes a key stable, why does React need keys during reconciliation, and why is an array index unsuitable when list entries can change order?

#### Task 3: Model state and interaction

Implement the comment toggle, comment form, and search behavior with React events and state. Use controlled inputs, immutable updates, and derived values rather than duplicate state. Lift state only to the closest common owner that needs it.

**Theory question:** Distinguish props, stored state, and derived values. Explain why direct mutation can produce incorrect React behavior and when lifting state is preferable to introducing context.

#### Task 4: Load and represent remote data

Load and validate the bear data within the React application. Represent loading, success, empty, and error states explicitly; prevent stale requests from overwriting newer results; and retain the image fallback behavior from Playground 1.

**Theory question:** Why is fetching data a synchronization with an external system rather than part of pure rendering? Explain how cleanup or cancellation prevents race conditions when a component unmounts or a request becomes irrelevant.

#### Task 5: Add client-side routing and verify the migration

Add at least a list route and a bear-detail route using a stable bear identifier as a route parameter. Use query parameters for optional search/filter view state where appropriate. Verify that every requirement from Playground 1 still works and that all Playground 2 quality commands pass.

**Theory question:** Distinguish client-side rendering, a single-page application, and client-side routing. Compare route parameters with query parameters, and describe one benefit and one cost of the SPA architecture used here.

---

## In-Class Accessibility Workshop
You might have noticed that the base project has a number of accessibility issues - your task is to explore the existing site and fix them. Use the tools presented in our accessibility workshop to test the accessibility of your app and write a summary of your reports below.

### Tasks
* Accessibility Checks:
  * **Color**: Test the current color contrast (text/background), report the results of the test, and then fix them by changing the assigned colors.
  * **Semantic HTML**: Report on what happens when you try to navigate the page using a screen reader. Fix those navigation issues.
  * **Audio**: The ``<audio>`` player isn't accessible to hearing impaired people — can you add some kind of accessible alternative for these users?
  * **Forms**:
    * The ``<input>`` element in the search form at the top could do with a label, but we don't want to add a visible text label that would potentially spoil the design and isn't really needed by sighted users. Fix this issue by adding a label that is only accessible to screen readers.
    * The two ``<input>`` elements in the comment form have visible text labels, but they are not unambiguously associated with their labels — how do you achieve this? Note that you'll need to update some of the CSS rule as well.
  * **Comment Section**: The show/hide comment control button is not currently keyboard-accessible. Can you make it keyboard accessible, both in terms of focusing it using the tab key, and activating it using the return key?
  * **The table**: The data table is not currently very accessible — it is hard for screen reader users to associate data rows and columns together, and the table also has no kind of summary to make it clear what it shows. Can you add some features to your HTML to fix this problem?


>
> _Note your findings here..._
>



# 4.HTTP, API-Design, BFF
Playground 4

### Qualitäts-Checks ausführen:
run before commit, to make sure ci/cd won't fail.

npm run format
npm run lint
npm run typecheck
npm run build

## Tasks

### Task 1: Set up the API workspace

- Set up npm workspaces with:
  - `apps/web`: React application
  - `apps/api`: Fastify API using TypeScript strict mode and ESM
- Implement `GET /health`, returning JSON with:
  - `status`
  - `version`
  - `uptime`
- Create a `Dockerfile` for both apps and a `compose.yaml`
- Enable `npm run dev` with hot reload
- Configure Vite to proxy `/api` requests to the API
- Extend ESLint, Prettier, Husky and CI from Playground 2 to both workspaces

**Done when:**

- On a clean clone, `docker compose up --build` serves the web app.
- `curl -i localhost:3000/health` returns `200` with JSON.
- CI is green for both workspaces.

**Theory:**

- Node’s event loop: why does one slow synchronous operation delay every request?
- What is a health endpoint for, and who calls it?



### Task 2: Move the Wikipedia call behind a BFF

- Implement:
  - `GET /api/bears`
  - `GET /api/bears/:id`
- Fetch and parse Wikipedia data server-side.
- Use a descriptive `User-Agent` header according to the Wikimedia policy.
- Add a timeout to the upstream Wikipedia call.
- Normalise and type the `Bear` object:
  - `id` must be a stable slug based on the binomial name.
  - Validate the data with Zod.
- Handle upstream failures:
  - Return `502` or `504`.
  - Never return an empty list.
  - The browser must no longer communicate directly with Wikipedia.

**Done when:**

- The web app shows the same bears as before, exclusively via `/api/bears`.
- With the upstream blocked, for example through a wrong hostname, the UI shows its error state.

**Theory:**

- What is a Backend for Frontend (BFF), and what moves from the browser to the server?
- Why is an empty `200` response on upstream failure worse than a `502`?

### Task 3: Design the comments API

- Implement:
  - `GET /api/bears/:id/comments`
  - `POST /api/bears/:id/comments`
  - `DELETE /api/comments/:commentId`
- `POST` returns:
  - `201 Created`
  - A `Location` header
- `DELETE` returns:
  - `204 No Content`
- Validate requests with Zod:
  - `author` and `text` must be non-empty.
  - Apply sensible length limits.
  - Return `400` for invalid input.
  - Return `404` for unknown bears or comments.
- Store comments in memory using a `Map`.
- Connect the comment section of the React app.

**Done when:**

- Comments created in the UI survive a page reload.
- Comments do not survive an API restart.
- You can explain why.
- `curl` demonstrates:
  - `201`
  - `204`
  - `400`
  - `404`

**Theory:**

- Safe, idempotent and cacheable HTTP methods.
- Why is `POST` used for creating resources?
- Why must `DELETE` be idempotent?
- What happens when a client retries a `POST`?

### Task 4: One error format for everything

- Create typed error classes.
- Implement one Fastify error handler that renders responses as RFC 9457 `application/problem+json`.
- Support the following responses:
  - `400` with an `errors` array
  - `404`
  - `502` or `504`
  - `500` without stack trace or internal details
- Add a request ID:
  - Generate one or take over an incoming `x-request-id`.
  - Return it in the response.
  - Include it in the log line.
  - Include it in the error instance.

**Done when:**

- `curl -i` shows `application/problem+json` and a request ID for:
  - `400`
  - `404`
  - `502`
  - A provoked `500`
- The request ID can be found in the API log.

**Theory:**

- Why exactly one error contract?
- Which information must never leave the server?
- How do request IDs connect a complaint to a log line?

### Task 5: CORS and the API contract

- Serve the built web app from another origin, for example:
  - `vite preview` on port `4173`
  - An absolute API URL
- Observe the request failing because of CORS.
- Configure `@fastify/cors` with an allow-list from the environment.
- Allow only the required methods and headers.
- Observe the preflight request for:
  - A `DELETE` request
  - A JSON `POST` request
- Generate OpenAPI 3.1 documentation from your Zod schemas using `@fastify/swagger`.
- Serve the documentation at `/api/docs`.

**Done when:**

- The preflight `OPTIONS` request and the successful cross-origin request are visible in DevTools.
- `/api/docs` lists every route, including the Problem Details schema.

**Theory:**

- Who enforces CORS?
- What is the difference between simple and preflighted requests?
- Why should `*` not be used together with credentials?
- Why does a BFF make most CORS problems disappear?






# 5.Persistence Datamodelling
Playground 5 

## Task 

### Task 1: Add PostgreSQL to the stack
- db service in compose.yaml: PostgreSQL current major, named volume, healthcheck; the API starts only when db is healthy
- DATABASE_URL from the environment; all env vars validated with zod at startup
- A connection pool (pg.Pool), never a connection per request
- GET /health/ready: 200 only if a trivial query succeeds; /health stays a pure liveness check

**Done** : on a clean clone docker compose up --build starts db and api; /health/ready returns a 503 Problem while the database is stopped and 200 once it is back.

**Theory**: Liveness versus readiness: who uses each, and what goes



### Task 2: Model bears and comments, first migration
- Drizzle schema: bears (id = slug PK, name, binomial, image_url, range, fetched_at) and comments (uuid id, bear_id FK ON DELETE CASCADE, author, text, created_at) plus the indexes you expect
- Generate the SQL migration with drizzle-kit and commit it; npm run db:migrate and npm run db:seed
- The seed fetches bears through your Playground 4 BFF code (or a committed fixture) and upserts them
- GET /api/bears now reads from the database

**Done**: on an empty database db:migrate and db:seed create the tables and the bears, the migration SQL is in the repository, and the UI works without a live Wikipedia call.

**Theory**: Why migrations instead of creating tables from code at startup? What does forward-only mean, and what goes wrong when two branches both create migration 0003? Natural versus surrogate key: when is which appropriate?




### Task 3: Introduce a repository layer
- BearRepository and CommentRepository as TypeScript interfaces, implemented with Drizzle
- Route handlers and services depend on the interfaces only; the implementation is injected (Fastify decorators or plugin options)
- Keep the in-memory implementation from Playground 4 and use it in your tests
- Comments are now persisted

**Done**: no route handler contains SQL or ORM calls; comments survive an API restart; the test suite runs against the in-memory repositories without a database.

**Theory**: What does the repository hide, and what does it cost? Explain the N+1 problem using "comments for all bears" and show how your repository avoids it.




### Task 4: Pagination, filtering and one measured index
- GET /api/bears/:id/comments cursor-paginated: limit, cursor based on created_at and id, response contains nextCursor • ?q= on GET /api/bears filters by name
- A script seeds 100,000 comments; EXPLAIN ANALYZE for the comments query without and with an index on (bear_id, created_at, id)
- Both plans and timings go into your README; the index lives in a migration

**Done**: the UI pages through comments; the README shows the two query plans and the measured difference; the index lives in a migration.

**Theory**: Why does offset pagination get slower and skip or repeat rows, and how does a cursor avoid that? What is a B-tree index, why does the column order in a composite index matter, and why may PostgreSQL ignore an index on a small table?



### Task 5: Transactions and the lost update
- POST /api/comments/:id/report increments report_count; at three reports the comment is hidden (hidden_at)
- First the naive version: read, increment in TypeScript, write; a script sends 50 concurrent reports; observe the final count
- Then the fix: a transaction with SELECT ... FOR UPDATE, or an atomic UPDATE ... SET report_count = report_count + 1 ... RETURNING; run the script again
- The transaction boundary belongs in the service, not in the repository

**Done**: the race is reproducible with the naive version, the fixed version ends with exactly 50, and both the script and your explanation are in the repository.

**Theory**: Explain ACID and the lost-update anomaly. What does PostgreSQL's default isolation level (read committed) guarantee, and what not? Compare pessimistic locking, atomic updates and optimistic concurrency with a version column.


# Playgroung 6: Authentication & Authorization


### Task 1: Users and password storage
- users table via migration: id, email unique, password_hash, role, created_at
- POST /api/auth/register: zod validates e-mail format and password length (at least 12, no
composition rules)
- Hash with argon2id, store only the hash; a duplicate e-mail yields a 409 Problem

**Done**: registering works from the UI, SELECT password_hash FROM users shows argon2 hashes only,
duplicate registration yields 409.

**Theory**: Why hash instead of encrypt, what do salt and work factor do, and why is a deliberately slow hash a feature?
Why does NIST SP 800-63B prefer length over composition rules? What is the trade-off between a clear 409 and user
enumeration?




### Task 2: Login and session, with a written decision
- POST /api/auth/login, POST /api/auth/logout, GET /api/auth/me
- Decide: server-side session (cookie with id, sessions in PostgreSQL) or JWT; write a tenline ADR in the README (context, options, decision, consequences)
- Cookie flags right: HttpOnly, Secure in production, SameSite=Lax, Path; logout actually
invalidates the credential
- React app shows the logged-in user and a logout button

#### ADR: Authentication Mechanism (Server-Side Sessions vs. JWT)
- **Context:** The Bear application requires user authentication across its React SPA and Fastify API, backed by an existing PostgreSQL database, with immediate logout invalidation and protection against XSS/CSRF.
- **Options:** (1) Stateless signed JWTs stored in `localStorage` or cookies; (2) Stateful server-side sessions stored in PostgreSQL referenced by a random `HttpOnly` session cookie.
- **Decision:** We chose **server-side sessions in PostgreSQL** with an opaque random session ID stored in a cookie (`HttpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/`).
- **Consequences:** Logout immediately revokes access by deleting the session row in PostgreSQL, and `HttpOnly` prevents JavaScript/XSS from reading the credential. In return, every authenticated request incurs one indexed database lookup (`sessions.id`).


**Done**: /api/auth/me returns the user after login and a 401 Problem after logout or without a cookie; the
ADR is in the README.

**Theory**: Compare session cookies and JWTs regarding revocation, statelessness, size and storage in the browser.
What does an XSS attacker get in each case, and how does SameSite relate to CSRF?


### Task 3: Authorisation for comments
- Comments get an author_id; creating requires a login (401 otherwise)
- Deleting is allowed for the author and for users with the role moderator (403 otherwise);
seed one moderator
- Enforce in one place on the server (preHandler or policy function); the UI only hides the
delete button where the call would fail

**Done**: a curl matrix (anonymous, author, other user, moderator) shows 401, 204, 403 and 204 for
DELETE; the UI matches.

**Theory**: Authentication versus authorisation, 401 versus 403. Explain RBAC and ownership checks, what an IDOR
vulnerability is (OWASP A01 Broken Access Control) and why hiding a button in the client is not a security control.


## Playground 7: Server Performance Caching, Realtime Jobs

### Task 1: HTTP caching with ETags
- GET /api/bears and GET /api/bears/:id: a Cache-Control policy (e.g. public, max-age=60, stalewhile-revalidate=300) and an ETag
- Answer If-None-Match with 304 and an empty body
- Comments and everything behind a login: private, no-store, or no-cache with validation, as
appropriate
- Check the behaviour in the browser's network tab and with curl

**Done**: a repeated request to /api/bears with If-None-Match returns 304; a data change produces a new
ETag; authenticated responses are never stored by a shared cache.

#### Local Testing (HTTP Caching & ETags)

**1. Public bears (`200 OK` + `ETag` & `Cache-Control`)**
curl.exe -i http://localhost:3000/bears

Expected output:
HTTP/1.1 200 OK
cache-control: public, max-age=60, stale-while-revalidate=300
etag: "<hash>"
content-type: application/json; charset=utf-8

[{"id":"u-americanus","name":"American black bear", ...}]

---

**2. Conditional request (`If-None-Match` -> `304 Not Modified`)**
curl.exe --% -i -H "If-None-Match: \"<etag-from-step-1>\"" http://localhost:3000/bears

Expected output:
HTTP/1.1 304 Not Modified
cache-control: public, max-age=60, stale-while-revalidate=300
etag: "<hash>"

---

**3. Private comments (`private, no-cache` + `ETag`)**
curl.exe -i http://localhost:3000/bears/u-arctos/comments

Expected output:
HTTP/1.1 200 OK
cache-control: private, no-cache
etag: "<hash>"
content-type: application/json; charset=utf-8

[...]

---

**4. Authenticated user endpoint (`private, no-store`)**
curl.exe -i -b cookies.txt http://localhost:3000/auth/me

Expected output:
HTTP/1.1 200 OK
cache-control: private, no-store
vary: Cookie
content-type: application/json; charset=utf-8

{"id":"...","email":"alice@example.com","role":"user","createdAt":"..."}



### Theory HTTP Caching

#### 1. Freshness vs. Validation
- **Freshness (`max-age=60`):** Solange eine gecachte Antwort innerhalb ihrer Lebensdauer (`max-age`) liegt, gilt sie als *fresh*. Der Browser liefert sie direkt aus dem lokalen Cache aus, ohne überhaupt eine Netzwerkverbindung zum Server aufzubauen (`200 from disk/memory cache`).
- **Validation (`ETag` + `If-None-Match`):** Sobald die Lebensdauer abgelaufen ist (*stale*) oder `no-cache` gesetzt wurde, prüft der Browser per Conditional Request (`If-None-Match: "<etag>"`), ob sich die Ressource geändert hat. Ist der Inhalt unverändert, antwortet der Server mit **`304 Not Modified`** (ohne Body, spart Bandbreite) und setzt den Freshness-Timer zurück. Hat sich der Inhalt geändert, sendet der Server **`200 OK`** mit den neuen Daten und einem neuen `ETag`.

#### 2. Private vs. Public Caches
- **`public`:** Die Antwort darf sowohl im lokalen Browser-Cache (*private cache*) als auch in gemeinsamen Zwischenspeichern (*shared caches* wie CDNs oder Reverse Proxies) abgelegt und an andere Nutzer ausgeliefert werden (geeignet für öffentliche Daten wie `/api/bears`).
- **`private`:** Die Antwort ist für einen einzelnen Nutzer bestimmt. Sie darf nur im lokalen Browser dieses Nutzers gespeichert werden, **niemals** in einem Shared Cache oder CDN (Pflicht für nutzerspezifische oder eingeloggte Ansichten).

#### 3. `no-store` vs. `no-cache`
- **`no-store`:** Absolutes Speicherverbot. Weder der Browser noch ein Proxy darf die Anfrage oder Antwort jemals auf Disk oder im RAM ablegen (eingesetzt für sensible Auth-Endpunkte wie `/api/auth/me`).
- **`no-cache`:** Die Antwort *darf* im Cache gespeichert werden, muss aber **vor jeder Wiederverwendung beim Server revalidiert** werden (`If-None-Match` -> `304` oder `200`). Trotz des Namens bedeutet es also „immer erst revalidieren“, nicht „nicht speichern“ (eingesetzt für dynamische Daten wie `/api/bears/:id/comments`).

#### 4. Wofür ist der `Vary`-Header?
- `Vary` teilt Caches mit, welche Request-Header (zusätzlich zur URL) darüber entscheiden, ob eine gecachte Antwort für einen eingehenden Request gültig ist.
- Beispiel: `Vary: Cookie` bei `/api/auth/me` stellt sicher, dass ein Cache niemals die Antwort von Nutzer A an Nutzer B ausliefert, weil unterschiedliche Session-Cookies vorliegen. `Vary: Origin` sorgt bei CORS dafür, dass Responses für unterschiedliche Origins getrennt gehalten werden.

#### 5. Mapping: PWA Client-Side Strategies -> HTTP Server Headers
| PWA Client-Side Strategy | Passender HTTP-Server-Header | Einsatz in unserer App |
| :--- | :--- | :--- |
| **Cache-First** | `Cache-Control: public, max-age=31536000, immutable` | Statische Vite-Build-Assets (JS/CSS mit Content-Hash im Dateinamen) |
| **Stale-While-Revalidate** | `Cache-Control: public, max-age=60, stale-while-revalidate=300` + `ETag` | Öffentliche Bären-Stammdaten (`GET /api/bears`, `GET /api/bears/:id`) |
| **Network-First / Revalidate** | `Cache-Control: private, no-cache` + `ETag` | Dynamische Kommentarlisten (`GET /api/bears/:id/comments`) |
| **Network-Only** | `Cache-Control: private, no-store` + `Vary: Cookie` | Authentifizierung & Session-Status (`POST /api/auth/*`, `GET /api/auth/me`) |


**Theory**: Freshness versus validation, private versus public caches, no-store versus no-cache, and what Vary is for. Map
the client-side strategies from the PWA unit to server headers.


### Task 2: Server-side cache for the upstream
- An in-process cache (TTL and maximum size, e.g. lru-cache) in front of the Wikipedia fetch and
the bear list query (cache-aside)
- Request coalescing: 50 concurrent cold requests cause exactly one upstream call
- Invalidate when the seed or a refresh changes the bears; hit and miss counters at /metrics
- Measure GET /api/bears with autocannon before and after; numbers into the README

**Done**: the README shows requests per second and p99 latency before and after; a counter proves one
upstream call for 50 parallel cold requests; /metrics shows hits and misses.

**Theory**: Cache-aside versus read-through, TTL versus event-based invalidation, and the cache stampede problem.
When would you move the cache to Redis, and what changes with several API instances?

#### Theory: Server-Side Caching

- **Cache-Aside vs. Read-Through:**
  - *Cache-Aside:* The application checks the cache first; on a miss, it fetches from the DB/upstream itself, populates the cache, and returns the result.
  - *Read-Through:* The application only talks to the cache layer, which automatically loads missing entries from the underlying data source on a miss.

- **TTL vs. Event-Based Invalidation:**
  - *TTL (Time-To-Live):* Entries expire automatically after a fixed duration (e.g., 60s) — simple and prevents stale data forever, but allows brief staleness until expiry.
  - *Event-Based Invalidation:* Cache entries are cleared immediately on data mutations (e.g., `POST /bears/refresh` or `db:seed`), guaranteeing immediate consistency when all write paths trigger invalidation.

- **Cache Stampede (Thundering Herd):**
  - When a hot cache key expires or starts cold under high concurrency, many parallel requests miss simultaneously and flood the DB/upstream with identical queries.
  - *Mitigation (Request Coalescing / Single-Flight):* Concurrent misses for the same key await the same in-flight `Promise`, resulting in **1** upstream call instead of *N*.

- **When to Move to Redis & Multi-Instance Behavior:**
  - An in-process cache works great for a **single API instance** (zero network latency).
  - With **multiple API instances**, each process has isolated memory (lower hit rates, duplicate upstream fetches, and inconsistent invalidation across nodes). Moving to **Redis** provides a shared distributed cache and centralized invalidation across all instances, at the cost of network roundtrips, serialization, and distributed locking.


### Task 3: Live comments with Server-Sent Events
- GET /api/bears/:id/comments/stream (text/event-stream) pushes comment.created and
comment.deleted from an in-process event bus
- Event ids, a heartbeat every 15 seconds, and Last-Event-ID support: a reconnecting client receives
what it missed
- The React app subscribes with EventSource and updates the list without reloading

**Done**: a comment posted in one browser window appears in a second window within a second; after an
API restart the second window reconnects and catches up.

**Theory**: Compare polling, long polling, SSE and WebSockets and justify SSE for this case. What does ordering per
entity mean, how does the server deal with a slow consumer, and why does the in-process bus stop working with two
API instances?

#### Theory: Live Comments & Server-Sent Events (SSE) 

- **Polling vs. Long Polling vs. SSE vs. WebSockets:**
  - *Short Polling:* Client sends periodic HTTP requests (e.g., every 3s). Simple, but wastes bandwidth and adds latency.
  - *Long Polling:* Server holds the request open until new data arrives or a timeout occurs, then the client immediately re-requests. Lower latency than polling, but high connection churn.
  - *Server-Sent Events (SSE):* One-way persistent HTTP stream (`text/event-stream`) from server to client with built-in browser `EventSource` auto-reconnect and `Last-Event-ID` resumption.
  - *WebSockets:* Full-duplex bidirectional TCP-like channel over HTTP Upgrade. Ideal for low-latency two-way protocols (games, collaborative cursors), but heavier to scale and lacks native HTTP semantics.
  - *Why SSE fits here:* Comment updates are strictly **server-to-client** notifications, while mutations already use standard `POST`/`DELETE` REST endpoints with session cookies and CSRF/CORS protections.

- **Ordering per Entity:**
  - Each event is assigned a monotonically increasing `id` on publish and scoped by `bearId`. Because SSE delivers frames sequentially over a single TCP stream per entity (`GET /api/bears/:id/comments/stream`), clients observe `comment.created` and `comment.deleted` for a bear in exact causal order.

- **Dealing with a Slow Consumer:**
  - Writing to an unbounded socket buffer for a stalled client causes memory growth. Before writing an SSE frame, the server checks `reply.raw.writableNeedDrain` (backpressure); if the socket buffer is saturated, the server closes the slow stream cleanly so the client can reconnect and catch up later without affecting healthy clients.

- **Why the In-Process Event Bus Stops Working with Two API Instances:**
  - Each Node.js process has its own isolated RAM. If User A posts a comment handled by **Instance 1**, only clients connected to Instance 1 receive the in-process event — clients streaming from **Instance 2** never see it. Scaling horizontally requires an external pub/sub broker (e.g., **Redis Pub/Sub** or **PostgreSQL `LISTEN/NOTIFY`**) so every instance broadcasts events to its connected SSE clients.

<p>© 2026 Leon Freudenthaler (Hochschule Campus Wien). All rights reversed.</p>
