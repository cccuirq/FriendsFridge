# Friend’s Fridge

Friend’s Fridge is a CS 409 final project for managing groceries and sharing ingredients and recipes with friends. Keep track of what you have, find something to cook, and ask a friend for an ingredient you are missing.

**[Open the live website](https://friendsfridge-rqc-20261208.denmarkeast.cloudapp.azure.com/)** · [Project proposal](https://docs.google.com/document/d/1UlzD680KIkKY2jyNW98FWANaL8JMyS2eL-Badco_-6Q/edit?tab=t.0) · [Design Decisions and Heuristic Evaluation](https://docs.google.com/document/d/1P3Xm_-ofbhygnNxXir1g7HRvMtk9I6PP3yuU_kNLZEo/edit?tab=t.0)

Create an account on the live website to try the app. Cloud accounts and inventory are separate from data created when running the project locally.

## Features

- **My Fridge:** add ingredients from the shared dictionary, edit quantities, use quick increase/decrease controls, and remove items. Choose **Only me** or **Friends** visibility for each ingredient.
- **Photo Recognition:** upload a JPG or PNG, review YOLO-World suggestions with local CLIP verification, correct names and quantities, and confirm which ingredients to add. Recognition alone does not change inventory; photos are processed in memory without being saved to disk.
- **Friends and messages:** search for people, send and respond to invitations, view accepted friends’ shared fridges, and chat. Conversations, unread indicators, and incoming invitations update through Server-Sent Events.
- **Ingredient requests:** request a quantity from a friend’s shared stock, accept or decline requests, and record the handoff. Completing a handoff transfers inventory in a MongoDB transaction and protects against duplicate submissions.
- **Recipes:** browse recommendations based on your stock, inspect missing ingredients, save recipes, create private recipes, and send recipe-sharing invitations to accepted friends.
- **Accounts:** register, sign in and out, and edit your display name or email from the account menu.

Photo suggestions require human review. Detection counts are not weight or volume estimates; quantities in grams or milliliters must be entered by the user. See the [recognition guide](docs/photo-recognition.md) and [test report](docs/photo-recognition-test-report.md) for model behavior and known limitations.

## Architecture

| Component | Implementation |
| --- | --- |
| Frontend | HTML, CSS, and JavaScript ES modules with hash-based navigation |
| Web server and API | Node.js 22+, `node:http`, and the official MongoDB driver |
| Database | MongoDB replica set with schema validation, indexes, and transactions |
| Photo recognition | Python 3.11, FastAPI, YOLO-World Large v2, and CLIP ViT-B/32 on CPU |
| Live hosting | Azure Linux VM, Docker Compose, and Caddy for HTTPS |

The Node server serves both the frontend and authenticated API. It forwards photo uploads to the internal Python service; confirmed ingredients are written to the same MongoDB inventory used by manual entry. Login uses server-side sessions and HttpOnly cookies, with Secure cookies in production.

## Run locally

Requires **Node.js 22 or newer**. Install dependencies and start the local database:

```sh
npm ci
npm run db:local
```

The database helper starts a MongoDB replica set, initializes the schema, and seeds the ingredient dictionary and sample recipes. It stores data in `.local/mongodb/`; leave this terminal running.

In a second terminal, from the project directory:

```sh
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Use `npm run dev` for automatic server restarts during development.

Default settings work without a `.env` file. For Docker MongoDB, Atlas, or another replica set, follow the [database setup guide](docs/database/README.md). Optional environment variables are:

| Variable | Default / purpose |
| --- | --- |
| `PORT` | `3000` |
| `HOST` | `127.0.0.1`; set explicitly when a hosting environment requires another bind address |
| `MONGODB_URI` | Local replica set connection; use your own URI for a hosted database |
| `MONGODB_DB` | `friends_fridge` |
| `RECOGNITION_URL` | `http://127.0.0.1:8001` |
| `NODE_ENV` | Set to `production` behind HTTPS to enable Secure session cookies |

Keep credentials out of Git. Cross-document operations require a MongoDB replica set or sharded cluster.

### Enable photo recognition

Photo Recognition needs a separate Python environment and prepared model weights. Follow the [installation and model setup guide](docs/photo-recognition.md), including its Windows commands and troubleshooting instructions.

After installing dependencies and running `services/recognition/setup_model.py`, start the model service in another terminal. On macOS/Linux:

```sh
.venv/bin/python -m uvicorn app:app --app-dir services/recognition --host 127.0.0.1 --port 8001 --workers 1
```

Check [http://127.0.0.1:8001/health](http://127.0.0.1:8001/health). A `status` of `ready` means the model is available. Use one worker. The rest of the app supports manual ingredient entry when recognition is unavailable.

### GitHub Codespaces

The repository also includes a `.devcontainer/` configuration for the Node, MongoDB, and Python services. See the [Codespaces setup guide](docs/codespaces-deployment.md). Codespaces is a development/demo option: stopping the Codespace takes its forwarded website offline, and its compute and storage allowances are limited.

## Live deployment

The [live website](https://friendsfridge-rqc-20261208.denmarkeast.cloudapp.azure.com/) runs on an Azure for Students VM in **Denmark East**, using **2 vCPUs and 4 GiB RAM**. Docker Compose runs four services:

- `web`: the frontend and Node API, including database initialization and seeding.
- `mongo`: a MongoDB replica set with persistent data in a Docker volume.
- `recognition`: the CPU-only YOLO-World and CLIP service, with weights prepared during the image build.
- `caddy`: HTTPS certificates and reverse proxying for the website.

Only ports **80 and 443** are public. MongoDB and recognition listen on loopback. Docker restart policies restore the services after the VM starts.

The current deployment runs continuously; automatic idle shutdown and wake-on-visit are **not enabled**. Running resources consume the student credit, and the subscription’s spending limit is enabled. Availability depends on the remaining credit.

See [deployment and maintenance instructions](deploy/README.md) for setup, health checks, data persistence, stopping the VM, and the verified live source revision. Deployment updates are manual; a push to GitHub does not automatically redeploy the website.

### Update the live deployment

1. Commit your changes and push them to this repository’s **`main`** branch.
2. Open [Azure Portal](https://portal.azure.com/), launch **Cloud Shell**, and select **Bash**.
3. Copy and run this entire block in Cloud Shell:

```bash
az account set --subscription e4012a84-b33a-4887-9e76-4e7fadc134b7

az vm run-command invoke \
  --resource-group friends-fridge-student \
  --name friends-fridge \
  --command-id RunShellScript \
  --scripts '
set -eu
cd /opt/friends-fridge

git stash push --include-untracked \
  -m "Backup deployment configuration" -- .dockerignore deploy

git switch main
git pull --ff-only origin main

after_pull_commit=$(git rev-parse --short HEAD)
cd deploy
docker compose up -d --build --wait --wait-timeout 300
docker compose restart caddy
docker compose ps
printf "Deployed commit: %s\n" "$after_pull_commit"
' \
  --query "value[].message" \
  --output tsv
```

The backup step handles the deployment files originally copied onto the VM;
`git switch main` moves the checkout from its original pinned revision onto the
update branch. With the current Compose configuration, the update retains
`deploy/.env` and the MongoDB data volume. Model/dependency changes can take
several minutes to build, and the website may be briefly unavailable during
service restarts.

After the command finishes, check the public API from Cloud Shell:

```bash
curl --fail https://friendsfridge-rqc-20261208.denmarkeast.cloudapp.azure.com/api/health
```

A successful response contains `"status":"ok"`. Confirm that the deployment
output lists the expected commit and healthy services, then open the website
and hard-refresh the browser. Try Photo Recognition after changing model or
recognition code. These commands update the existing student VM and its
containers; keep the subscription’s spending limit enabled.

## Testing

Run the Node application and database tests:

```sh
npm test
```

Tests use an independent temporary MongoDB replica set. They cover authentication, privacy, inventory changes, friendship and recipe-sharing flows, ingredient handoffs, recognition API validation, transaction rollback, and concurrent retries. The first run may download a MongoDB binary.

With the Python recognition environment installed:

```sh
.venv/bin/python -m pytest services/recognition -q
```

These automated tests do not measure model accuracy. The [recognition test report](docs/photo-recognition-test-report.md) records real-photo checks separately. The Azure deployment was also checked over public HTTPS for registration, login/logout, real model inference, inventory confirmation, and duplicate-submit protection.

## Repository guide

| Path | Purpose |
| --- | --- |
| `server.js`, `src/app.js` | Server startup, static files, and API routing |
| `public/` | Browser UI, page modules, styles, and cached food images |
| `src/modules/` | Accounts, friends, conversations, inventory, recipes, requests, and recognition proxy |
| `src/db/`, `database/` | MongoDB connections, schemas, migrations, and seeds |
| `services/recognition/` | Python model service, weight preparation, and recognition tests |
| `shared/` | Ingredient vocabulary and shared image catalog |
| `deploy/` | Dockerfiles, Compose configuration, HTTPS proxy, and VM setup |
| `tests/` | Node unit, integration, and database tests |
| `docs/` | Setup guides, API references, and recognition reports |

## Further documentation

- [Design Decisions and Heuristic Evaluation](https://docs.google.com/document/d/1P3Xm_-ofbhygnNxXir1g7HRvMtk9I6PP3yuU_kNLZEo/edit?tab=t.0)
- [User & Friends API](docs/api/user-friends.md)
- [Inventory API](docs/api/inventory.md)
- [Recipe-sharing API](docs/api/recipe-sharing.md)
- [Photo Recognition API](docs/api/photo-recognition.md)
- [Default food images and source attribution](docs/default-images.md)

`GET /api/health` checks the web app’s MongoDB connection. The internal recognition service has its own `/health` endpoint.
