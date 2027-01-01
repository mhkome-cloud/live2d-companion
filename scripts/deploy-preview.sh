#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

PROJECT_ID="${GCP_PROJECT_ID:-phat-ethos-94flp}"
REGION="${GCP_REGION:-asia-southeast1}"
SERVICE_NAME="${CLOUD_RUN_SERVICE:-live2d-companion}"

echo "==> [1/2] Building web app for preview..."
if command -v bun >/dev/null 2>&1; then
  bun run build
else
  npm run build
fi

echo "==> [2/2] Deploying preview to Cloud Run (${SERVICE_NAME} / ${REGION})..."
CLOUDSDK_CORE_INTERACTIVE_UX_STYLE=OFF gcloud alpha run deploy "$SERVICE_NAME" \
  --project="$PROJECT_ID" \
  --billing-project="$PROJECT_ID" \
  --source . \
  --no-build \
  --base-image=nodejs22 \
  --run-upload \
  --region="$REGION" \
  --allow-unauthenticated \
  --max=1 \
  --no-cpu-boost \
  --labels=managed-by=antigravity \
  --quiet
