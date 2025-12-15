#!/bin/bash

# Wrapper script that ensures deployment bucket exists before deploying
# Usage: ./scripts/deploy.sh [--stage <stage>] [other serverless args]

# Extract stage from arguments and preserve all arguments
STAGE="dev"
ARGS=("$@")

for i in "${!ARGS[@]}"; do
  arg="${ARGS[$i]}"
  if [[ $arg == --stage ]]; then
    STAGE="${ARGS[$i+1]}"
  elif [[ $arg == --stage=* ]]; then
    STAGE="${arg#--stage=}"
  fi
done

# Ensure bucket exists
export STAGE=$STAGE
node scripts/ensure-deployment-bucket.js "$@"

# Deploy with all original arguments
sls deploy "$@"



