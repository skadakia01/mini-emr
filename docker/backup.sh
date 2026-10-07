#!/bin/sh
# Nightly pg_dump with retention. Runs in the `backup` service (postgres image).
# Custom format (-Fc) is compressed and restorable with pg_restore; files are encrypted
# with ENCRYPTION_KEY (AES-256 via openssl) when it's set.
set -eu
INTERVAL_SECONDS="${BACKUP_INTERVAL_SECONDS:-86400}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
mkdir -p /backups
command -v openssl >/dev/null || apk add --no-cache openssl >/dev/null
while true; do
  STAMP=$(date -u +%Y%m%dT%H%M%SZ)
  OUT="/backups/mini-emr-${STAMP}.dump"
  echo "[backup] $(date -u) dumping to ${OUT}"
  if pg_dump -Fc "${DATABASE_URL}" > "${OUT}.tmp"; then
    if [ -n "${ENCRYPTION_KEY:-}" ]; then
      openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:ENCRYPTION_KEY -in "${OUT}.tmp" -out "${OUT}.enc" && rm "${OUT}.tmp"
      echo "[backup] wrote ${OUT}.enc ($(wc -c < "${OUT}.enc") bytes)"
    else
      mv "${OUT}.tmp" "${OUT}"
      echo "[backup] wrote ${OUT} (unencrypted: set ENCRYPTION_KEY)"
    fi
  else
    echo "[backup] pg_dump FAILED" >&2
    rm -f "${OUT}.tmp"
  fi
  find /backups -name 'mini-emr-*' -mtime "+${KEEP_DAYS}" -print -delete
  sleep "${INTERVAL_SECONDS}"
done
