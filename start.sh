#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$REPO_DIR"

SKIP_PULL="${SKIP_PULL:-0}"
FORCE_BUILD="${FORCE_BUILD:-0}"

log() {
  printf '[start.sh %s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"
}

BEFORE_REV=""
AFTER_REV=""

# Step 1: Pull latest changes if enabled and git is available
if [[ "$SKIP_PULL" != "1" ]]; then
  if ! command -v git >/dev/null 2>&1; then
    log "WARN: git command not found; skipping git pull and using local files."
  elif ! git -c safe.directory="$REPO_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    log "WARN: $REPO_DIR is not a git work tree; skipping git pull."
  else
    BEFORE_REV="$(git -c safe.directory="$REPO_DIR" rev-parse HEAD 2>/dev/null || true)"
    log "Pulling latest code from git..."
    if ! git -c safe.directory="$REPO_DIR" pull --ff-only; then
      log "WARN: git pull failed; continuing with existing local code."
    fi
    AFTER_REV="$(git -c safe.directory="$REPO_DIR" rev-parse HEAD 2>/dev/null || true)"
  fi
else
  log "SKIP_PULL=1 set; skipping git pull."
fi

CODE_UPDATED=0
if [[ -n "$BEFORE_REV" && -n "$AFTER_REV" && "$BEFORE_REV" != "$AFTER_REV" ]]; then
  CODE_UPDATED=1
  log "Code updated: $BEFORE_REV -> $AFTER_REV"
fi

install_deps() {
  local dir="$1"
  if [[ ! -d "$dir/node_modules" && -f "$dir/package-lock.json" ]]; then
    log "Installing dependencies with npm ci in $dir..."
    CI=true npm --prefix "$dir" ci --include=dev --no-audit --no-fund
  else
    log "Installing dependencies with npm install in $dir..."
    CI=true npm --prefix "$dir" install --include=dev --no-audit --no-fund
  fi
}

# Step 2: Install dependencies and build backend if needed
if [[ "$FORCE_BUILD" == "1" || "$CODE_UPDATED" == "1" || ! -d "$REPO_DIR/node_modules" || ! -f "$REPO_DIR/dist/index.js" ]]; then
  install_deps "$REPO_DIR"
  log "Building backend..."
  npm --prefix "$REPO_DIR" run build
else
  log "Backend already built and no new commits; skipping backend build."
fi

# Step 3: Install dependencies and build Angular frontend (production) if needed
FRONTEND_DIR="$REPO_DIR/frontend-ngx"
FRONTEND_INDEX="$FRONTEND_DIR/dist/frontend-ngx/browser/index.html"

if [[ "$FORCE_BUILD" == "1" || "$CODE_UPDATED" == "1" || ! -d "$FRONTEND_DIR/node_modules" || ! -f "$FRONTEND_INDEX" ]]; then
  install_deps "$FRONTEND_DIR"
  log "Building Angular frontend (production)..."
  CI=true NG_CLI_ANALYTICS=false npm --prefix "$FRONTEND_DIR" run build -- --configuration production
else
  log "Frontend already built and no new commits; skipping frontend build."
fi

# Step 4: Ensure local HTTPS certificates exist if certs/encode.sh is available
CERT_KEY="$REPO_DIR/certs/cert.key"
CERT_PEM="$REPO_DIR/certs/cert.pem"
CERT_SCRIPT="$REPO_DIR/certs/encode.sh"

if [[ ! -f "$CERT_KEY" || ! -f "$CERT_PEM" ]]; then
  if [[ ! -f "$CERT_SCRIPT" ]]; then
    log "WARN: $CERT_SCRIPT not found; HTTPS will remain disabled."
  elif ! command -v openssl >/dev/null 2>&1; then
    log "WARN: openssl command not found; cannot generate HTTPS certificates (HTTPS disabled)."
  else
    log "HTTPS certificates missing; generating via certs/encode.sh..."
    if ! bash "$CERT_SCRIPT"; then
      log "WARN: Failed to generate HTTPS certificates; continuing with HTTP only."
    fi
  fi
fi

# Step 5: Start Node server as PID 1
ENTRY="$REPO_DIR/dist/index.js"
if [[ ! -f "$ENTRY" ]]; then
  log "ERROR: Missing backend entry point at $ENTRY"
  exit 1
fi

log "Starting server: node $ENTRY"
exec node "$ENTRY"
