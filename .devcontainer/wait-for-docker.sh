#!/bin/sh
set -eu

attempt=0
until docker info --format '{{.ServerVersion}}' 2>/dev/null; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 30 ]; then
    printf '%s\n' 'Docker did not become ready in 60 seconds.' >&2
    if [ -r /tmp/dockerd.log ]; then
      tail -n 25 /tmp/dockerd.log >&2
    fi
    exit 1
  fi
  sleep 2
done
