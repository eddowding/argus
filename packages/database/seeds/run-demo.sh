#!/bin/bash
set -a
source ../../../apps/web/.env.local
set +a
pnpm exec tsx demo-sales-account.ts
