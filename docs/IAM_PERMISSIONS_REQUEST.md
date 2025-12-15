# 🔐 IAM Permissions Request for Fish API Deployment

## 📋 What to Request from AWS Administrator

Request the following permissions for the IAM user: **`Dev-account`** (Account: `236897075510`)

---

## ✅ **Option 1: Full Administrator Access (Recommended)**

**Easiest and fastest option** - Request the AWS managed policy:

```
AdministratorAccess
```

This gives full access to all AWS services and is the simplest way to ensure deployment works.

**How to attach:**
1. AWS Console → IAM → Users → `Dev-account`
2. Click "Add permissions" → "Attach policies directly"
3. Search for and select `AdministratorAccess`
4. Click "Next" → "Add permissions"

---

## ✅ **Option 2: Custom Policy (More Restrictive)**

If they prefer a more restrictive policy, use this custom policy:

### **Policy Name:** `FishAPIDeploymentPolicy`

### **Policy JSON:**

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "CloudFormationFullAccess",
      "Effect": "Allow",
      "Action": [
        "cloudformation:*"
      ],
      "Resource": "*"
    },
    {
      "Sid": "LambdaFullAccess",
      "Effect": "Allow",
      "Action": [
        "lambda:*"
      ],
      "Resource": "*"
    },
    {
      "Sid": "DynamoDBFullAccess",
      "Effect": "Allow",
      "Action": [
        "dynamodb:*"
      ],
      "Resource": "*"
    },
    {
      "Sid": "S3FullAccess",
      "Effect": "Allow",
      "Action": [
        "s3:*"
      ],
      "Resource": "*"
    },
    {
      "Sid": "APIGatewayFullAccess",
      "Effect": "Allow",
      "Action": [
        "apigateway:*"
      ],
      "Resource": "*"
    },
    {
      "Sid": "IAMRoleManagement",
      "Effect": "Allow",
      "Action": [
        "iam:CreateRole",
        "iam:DeleteRole",
        "iam:GetRole",
        "iam:PassRole",
        "iam:AttachRolePolicy",
        "iam:DetachRolePolicy",
        "iam:PutRolePolicy",
        "iam:DeleteRolePolicy",
        "iam:GetRolePolicy",
        "iam:ListRolePolicies",
        "iam:ListAttachedRolePolicies",
        "iam:UpdateRole",
        "iam:TagRole",
        "iam:UntagRole"
      ],
      "Resource": "*"
    },
    {
      "Sid": "CloudWatchLogsAccess",
      "Effect": "Allow",
      "Action": [
        "logs:*"
      ],
      "Resource": "*"
    },
    {
      "Sid": "EventBridgeAccess",
      "Effect": "Allow",
      "Action": [
        "events:*"
      ],
      "Resource": "*"
    },
    {
      "Sid": "STSAccess",
      "Effect": "Allow",
      "Action": [
        "sts:GetCallerIdentity"
      ],
      "Resource": "*"
    }
  ]
}
```

**How to create:**
1. AWS Console → IAM → Policies → "Create policy"
2. Click "JSON" tab
3. Paste the JSON above
4. Name it: `FishAPIDeploymentPolicy`
5. Create policy
6. Attach to `Dev-account` user

---

## ✅ **Option 3: Minimum Required Permissions (Most Restrictive)**

If they want the absolute minimum, here are the specific actions needed:

### **Required Services & Actions:**

| Service | Required Actions |
|---------|-----------------|
| **CloudFormation** | `CreateStack`, `UpdateStack`, `DeleteStack`, `DescribeStacks`, `DescribeStackEvents`, `DescribeStackResources`, `ListStacks`, `ValidateTemplate` |
| **Lambda** | `CreateFunction`, `UpdateFunction`, `DeleteFunction`, `GetFunction`, `ListFunctions`, `InvokeFunction`, `UpdateFunctionConfiguration`, `AddPermission`, `RemovePermission` |
| **DynamoDB** | `CreateTable`, `DeleteTable`, `DescribeTable`, `ListTables`, `PutItem`, `GetItem`, `Query`, `Scan`, `UpdateItem`, `DeleteItem`, `BatchWriteItem` |
| **S3** | `CreateBucket`, `DeleteBucket`, `ListBucket`, `GetObject`, `PutObject`, `DeleteObject`, `ListAllMyBuckets` |
| **API Gateway** | `CreateRestApi`, `DeleteRestApi`, `GetRestApi`, `PutRestApi`, `CreateResource`, `DeleteResource`, `PutMethod`, `DeleteMethod`, `PutIntegration`, `CreateDeployment`, `GetDeployment` |
| **IAM** | `CreateRole`, `DeleteRole`, `GetRole`, `PassRole`, `AttachRolePolicy`, `DetachRolePolicy`, `PutRolePolicy`, `DeleteRolePolicy` |
| **CloudWatch Logs** | `CreateLogGroup`, `DeleteLogGroup`, `PutLogEvents`, `DescribeLogGroups` |
| **EventBridge** | `PutRule`, `DeleteRule`, `PutTargets`, `RemoveTargets` |
| **STS** | `GetCallerIdentity` |

**Note:** This is more complex to set up and maintain. Option 1 (AdministratorAccess) is strongly recommended.

---

## 📝 **Email Template to Send**

```
Subject: IAM Permissions Request - Fish API Deployment

Hi [AWS Admin Name],

I need to deploy a Serverless Framework application (Fish API) to AWS account 236897075510.

Please attach the following permissions to IAM user: Dev-account

Option 1 (Recommended): Attach the AWS managed policy "AdministratorAccess"
   OR
Option 2: Create and attach the custom policy provided in IAM_PERMISSIONS_REQUEST.md

These permissions are needed for:
- CloudFormation (to create/update infrastructure)
- Lambda (to deploy functions)
- DynamoDB (to create tables)
- S3 (to store data)
- API Gateway (to create REST API)
- IAM (to create execution roles)
- CloudWatch Logs (for logging)
- EventBridge (for scheduled tasks)

Once permissions are added, I'll verify and proceed with deployment.

Thanks!
```

---

## ✅ **How to Verify Permissions After They're Added**

Run these commands to verify:

```bash
cd /Users/sacha.cassar/Desktop/sideprojects/fish-api-microservice

# Test CloudFormation
aws cloudformation describe-stacks --region eu-central-1

# Test DynamoDB
aws dynamodb list-tables --region eu-central-1

# Test S3
aws s3 ls --region eu-central-1

# Test Lambda
aws lambda list-functions --region eu-central-1 --max-items 1

# If all above work, try deployment
npm run deploy:dev
```

---

## 🎯 **Recommendation**

**Request Option 1 (AdministratorAccess)** because:
- ✅ Simplest to set up
- ✅ Guaranteed to work
- ✅ No permission issues
- ✅ Can be removed after deployment if needed
- ✅ Standard practice for deployment accounts

---

## 📚 **Additional Notes**

- **Region**: We're deploying to `eu-central-1`
- **Account**: `236897075510`
- **User**: `Dev-account`
- **Service**: `fish-api-microservice`

After permissions are added, it may take 1-2 minutes to propagate. Then you can proceed with deployment!



