# Cost Breakdown: 800 Cephalopod Species Enhancement

## Overview

This document breaks down the costs for enhancing **800 cephalopod species** with AI and writing them to DynamoDB.

---

## 💰 **Total Cost Estimate**

### **Best Case Scenario**
- **AI Enhancement:** $1.02
- **DynamoDB Writes:** $0.001
- **Total:** **~$1.02**

### **Realistic Scenario** (10% retry rate)
- **AI Enhancement:** $1.13
- **DynamoDB Writes:** $0.001
- **Total:** **~$1.13**

### **Conservative Scenario** (20% retry rate)
- **AI Enhancement:** $1.23
- **DynamoDB Writes:** $0.001
- **Total:** **~$1.23**

---

## 🤖 **AI Enhancement Costs (OpenAI)**

### **Model:** `gpt-4o-mini`

**OpenAI Pricing** (as of 2024):
- **Input tokens:** $0.15 per 1M tokens
- **Output tokens:** $0.60 per 1M tokens

### **Token Usage Per Request**

| Component | Tokens | Notes |
|-----------|--------|-------|
| System message | ~50 | Fixed |
| User prompt | ~450-600 | Varies by species data |
| **Total Input** | **~500-650** | Average: ~550 tokens |
| **Output (max)** | **2000** | `maxOutputTokens: 2000` |
| **Total per request** | **~2,550-2,650** | Average: ~2,550 tokens |

### **Cost Per Request**

```
Input cost:  550 tokens × $0.15 / 1M = $0.0000825
Output cost: 2000 tokens × $0.60 / 1M = $0.0012
─────────────────────────────────────────────
Total per request:                    ≈ $0.00128
```

### **Cost for 800 Species**

#### **Best Case (No Retries)**
- **Requests:** 800
- **Input tokens:** 800 × 550 = **440,000 tokens** (0.44M)
- **Output tokens:** 800 × 2,000 = **1,600,000 tokens** (1.6M)
- **Cost:**
  - Input: 0.44M × $0.15 = **$0.066**
  - Output: 1.6M × $0.60 = **$0.96**
  - **Total: $1.026**

#### **Realistic (10% Retry Rate)**
- **Total requests:** 800 × 1.1 = **880 requests**
- **Input tokens:** 880 × 550 = **484,000 tokens** (0.484M)
- **Output tokens:** 880 × 2,000 = **1,760,000 tokens** (1.76M)
- **Cost:**
  - Input: 0.484M × $0.15 = **$0.073**
  - Output: 1.76M × $0.60 = **$1.056**
  - **Total: $1.129**

#### **Conservative (20% Retry Rate)**
- **Total requests:** 800 × 1.2 = **960 requests**
- **Input tokens:** 960 × 550 = **528,000 tokens** (0.528M)
- **Output tokens:** 960 × 2,000 = **1,920,000 tokens** (1.92M)
- **Cost:**
  - Input: 0.528M × $0.15 = **$0.079**
  - Output: 1.92M × $0.60 = **$1.152**
  - **Total: $1.231**

---

## 📊 **DynamoDB Write Costs**

### **On-Demand Pricing**

**DynamoDB Pricing** (as of 2024):
- **Write Request Units (WRU):** $1.25 per million WRUs
- **Per write:** $0.00000125 per write

### **Cost for 800 Writes**

- **Write operations:** 800 writes
- **Cost:** 800 × $0.00000125 = **$0.001**

**Note:** This is negligible compared to AI costs!

### **Storage Costs** (Monthly)

- **Item size:** ~2-5 KB per species (with enhanced metadata)
- **Total size:** 800 × 3 KB = **2.4 MB** = **0.0024 GB**
- **Monthly storage:** 0.0024 GB × $0.25/GB = **$0.0006/month**

**Storage cost is negligible** - less than $0.001 per month!

---

## 📈 **Cost Breakdown Summary**

| Component | Best Case | Realistic | Conservative |
|-----------|-----------|-----------|--------------|
| **AI Enhancement** | $1.026 | $1.129 | $1.231 |
| **DynamoDB Writes** | $0.001 | $0.001 | $0.001 |
| **DynamoDB Storage** | $0.0006/mo | $0.0006/mo | $0.0006/mo |
| **Total** | **$1.03** | **$1.13** | **$1.23** |

---

## ⏱️ **Time Estimation**

### **AI Enhancement Time**

- **Time per request:** ~2-3 seconds (API call + processing)
- **Sequential (no concurrency):** 800 × 2.5s = **~33 minutes**
- **With concurrency (20 parallel):** 800 × 2.5s / 20 = **~1.7 minutes**

### **DynamoDB Write Time**

- **Batch writes:** 800 items ÷ 25 per batch = **32 batches**
- **Time per batch:** ~0.1 seconds
- **Total write time:** 32 × 0.1s = **~3.2 seconds**

### **Total Sync Time**

- **Fetch from WoRMS:** ~5-10 minutes (recursive traversal)
- **AI Enhancement:** ~2-3 minutes (with concurrency)
- **DynamoDB Writes:** ~3 seconds
- **Total:** **~7-13 minutes**

---

## 💡 **Cost Optimization Strategies**

### **1. Skip Existing Species**

If you use `--skip-existing` flag:
- **Only new species** get enhanced
- **Cost savings:** Only pay for new species
- **Example:** If 700 already exist, only 100 new = **$0.13** instead of $1.13

### **2. Reduce Output Tokens**

Currently using `maxOutputTokens: 2000`. You could reduce to:
- `1500`: Saves ~$0.20 (20% reduction)
- `1000`: Saves ~$0.38 (40% reduction)

**Trade-off:** May truncate longer descriptions.

### **3. Process in Batches**

- **First batch:** 100 species → **$0.13**
- **Second batch:** 200 species → **$0.26**
- **Full sync:** 800 species → **$1.13**

### **4. Use Skip Existing for Updates**

- **First sync:** 800 species → **$1.13**
- **Subsequent syncs:** 0 new (all skipped) → **$0.001** (DynamoDB only)

---

## 🎯 **Recommended Estimate**

**For 800 cephalopod species: ~$1.10-1.20**

This accounts for:
- ✅ Average prompt size (~550 tokens)
- ✅ Maximum output tokens (2000 per request)
- ✅ 10% retry rate for failed requests
- ✅ DynamoDB write costs (negligible)

---

## 📋 **Cost Comparison**

| Scenario | Species | AI Cost | DynamoDB Cost | Total |
|----------|---------|---------|---------------|-------|
| **12 species** | 12 | $0.015 | $0.000015 | **$0.015** |
| **21 species** | 21 | $0.027 | $0.000026 | **$0.027** |
| **100 species** | 100 | $0.13 | $0.000125 | **$0.13** |
| **800 species** | 800 | $1.13 | $0.001 | **$1.13** |
| **All fish (33k)** | 33,000 | $45-55 | $0.04 | **$45-55** |

---

## ✅ **Summary**

### **AI Enhancement: ~$1.10-1.20**
- Input tokens: ~$0.07
- Output tokens: ~$1.05
- Retry overhead: ~$0.10

### **DynamoDB Writes: ~$0.001**
- Write operations: $0.001
- Storage: $0.0006/month

### **Total: ~$1.10-1.20 per full sync**

**Very cost-effective!** 🎉

For comparison:
- **12 species:** $0.015
- **800 species:** $1.13
- **33,000 fish:** $45-55

The cost scales linearly with the number of species, making it affordable even for large datasets.



