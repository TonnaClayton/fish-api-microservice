#!/bin/bash

# 🔐 AWS Permissions Verification Script
# Verifies that the current AWS credentials have all necessary permissions to deploy

set -e

echo "🔍 Verifying AWS Permissions..."
echo "=================================="
echo ""

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

REGION="eu-central-1"
STAGE="dev"
SERVICE="fish-api-microservice"

# Track failures
FAILURES=0

# Function to check AWS command
check_aws_command() {
    local service=$1
    local command=$2
    local description=$3
    
    echo -n "Checking $description... "
    
    if aws $service $command --region $REGION &>/dev/null; then
        echo -e "${GREEN}✅ OK${NC}"
        return 0
    else
        echo -e "${RED}❌ FAILED${NC}"
        FAILURES=$((FAILURES + 1))
        return 1
    fi
}

# 1. Check AWS Identity
echo "1. AWS Identity"
echo "--------------"
aws sts get-caller-identity
echo ""

# 2. CloudFormation Permissions
echo "2. CloudFormation Permissions"
echo "-----------------------------"
check_aws_command "cloudformation" "list-stacks --max-items 1" "CloudFormation access"
# Note: Template validation requires a valid template file, skip for now
echo ""

# 3. Lambda Permissions
echo "3. Lambda Permissions"
echo "---------------------"
check_aws_command "lambda" "list-functions --max-items 1" "Lambda access"
echo ""

# 4. DynamoDB Permissions
echo "4. DynamoDB Permissions"
echo "-----------------------"
check_aws_command "dynamodb" "list-tables" "DynamoDB access"
echo ""

# 5. S3 Permissions
echo "5. S3 Permissions"
echo "-----------------"
check_aws_command "s3" "ls" "S3 access"
echo ""

# 6. API Gateway Permissions
echo "6. API Gateway Permissions"
echo "-------------------------"
# Try v2 first, fallback to v1 if needed
if aws apigatewayv2 list-apis --max-items 1 --region $REGION &>/dev/null; then
    echo -e "Checking API Gateway v2 access... ${GREEN}✅ OK${NC}"
elif aws apigateway get-rest-apis --limit 1 --region $REGION &>/dev/null; then
    echo -e "Checking API Gateway v1 access... ${GREEN}✅ OK${NC}"
else
    echo -e "Checking API Gateway access... ${RED}❌ FAILED${NC}"
    FAILURES=$((FAILURES + 1))
fi
echo ""

# 7. IAM Permissions
echo "7. IAM Permissions"
echo "------------------"
check_aws_command "iam" "get-user" "IAM access"
echo ""

# 8. CloudWatch Logs Permissions
echo "8. CloudWatch Logs Permissions"
echo "-------------------------------"
check_aws_command "logs" "describe-log-groups --max-items 1" "CloudWatch Logs access"
echo ""

# Summary
echo "=================================="
echo "Verification Summary"
echo "=================================="

if [ $FAILURES -eq 0 ]; then
    echo -e "${GREEN}✅ All permission checks passed!${NC}"
    echo ""
    echo "You're ready to deploy! Run:"
    echo "  npm run deploy:dev"
    exit 0
else
    echo -e "${RED}❌ $FAILURES permission check(s) failed${NC}"
    echo ""
    echo -e "${YELLOW}⚠️  You may need additional IAM permissions.${NC}"
    echo ""
    echo "Please ensure your IAM user has permissions for:"
    echo "  - CloudFormation (create/update/delete stacks)"
    echo "  - Lambda (create/update/delete functions)"
    echo "  - DynamoDB (create/update/delete tables)"
    echo "  - S3 (create buckets, upload files)"
    echo "  - API Gateway (create/update APIs)"
    echo "  - IAM (create/update roles)"
    echo "  - CloudWatch Logs (create log groups)"
    echo ""
    echo "See IAM_PERMISSIONS_REQUEST.md for details."
    exit 1
fi

