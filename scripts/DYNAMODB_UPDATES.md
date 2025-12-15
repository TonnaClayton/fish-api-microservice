# DynamoDB Updates - Fish Enhancement Script

## 📊 **DynamoDB Table Information**

### **Table Name**
```
fish-api-microservice-species-{STAGE}
```

**Default Stage**: `prod` (can be changed with `--stage=dev`)

**Full Table Name**: `fish-api-microservice-species-prod`

### **Primary Key**
- **Partition Key**: `scientific_name` (String)

### **Table Location**
- **Region**: `eu-central-1` (configurable via `AWS_REGION` env var)
- **AWS Account**: Your configured AWS account

---

## 🔄 **Fields Updated/Added**

The enhancement script updates the following fields in DynamoDB:

### **1. Direct Field Updates** (Top-level fields)

| Field | Type | Description | Always Updated? |
|-------|------|-------------|-----------------|
| `description` | String | Comprehensive fish description (2-3 sentences) | ✅ Yes |
| `last_updated` | String (ISO 8601) | Timestamp of when record was enhanced | ✅ Yes |
| `is_toxic` | Boolean | Updated to `true` if fish is toxic | ⚠️ Only if toxic |
| `toxicity_mechanism` | String \| null | Detailed explanation of toxicity | ⚠️ Only if toxic |
| `depth_min` | Number | Minimum depth in meters | ⚠️ Only if available |
| `depth_max` | Number | Maximum depth in meters | ⚠️ Only if available |

### **2. Enhanced Metadata Object** (NEW field)

The script adds a new `enhanced_metadata` field containing enriched data:

```typescript
enhanced_metadata: {
  // Full canonical fish record (complete schema)
  canonical_record: {
    scientific_name: string;
    common_names: string[];
    water_type: "marine" | "freshwater" | "brackish";
    taxonomy: {
      family: string | null;
      genus: string | null;
    };
    habitat_type: string[]; // ["pelagic", "demersal", etc.]
    depth_range_m: { min: number; max: number } | null;
    angler_depth_notes: string | null;
    distribution_regions: string[]; // ["Mediterranean Sea", "Eastern Atlantic"]
    fao_areas: string[] | null; // ["37", "27"]
    fishing_methods: string[]; // ["bottom bait", "jigging"]
    typical_size_cm: { common: number | null; max: number | null };
    trophy_threshold_cm: number | null;
    diet: string[];
    risk_flags: {
      toxic_to_eat: boolean;
      toxic_to_handle: boolean;
      toxicity_types: string[];
    };
    description: string;
    toxicity_mechanism: string | null;
    confidence: {
      depth_range_m: "high" | "medium" | "low";
      distribution_regions: "high" | "medium" | "low";
      fao_areas: "high" | "medium" | "low";
      fishing_methods: "high" | "medium" | "low";
      trophy_threshold_cm: "high" | "medium" | "low";
      risk_flags: "high" | "medium" | "low";
    };
    data_sources: Array<{
      source: "FishBase" | "WoRMS" | "FAO ASFIS";
      reference_id: string;
      fields: string[];
    }>;
    image_filename: string;
    missing_fields: string[];
    needs_review: boolean;
  },
  
  // Metadata about enrichment
  enriched_at: string; // ISO 8601 timestamp
  
  // Extracted fields for easy access
  distribution_regions: string[]; // ["Mediterranean Sea", "Eastern Atlantic"]
  fishing_methods: string[]; // ["bottom bait", "jigging"]
  typical_size_cm: { common: number | null; max: number | null };
  trophy_threshold_cm: number | null;
  confidence: { /* confidence scores */ };
  needs_review: boolean;
  missing_fields: string[];
  data_sources: Array<{ /* data sources */ }>;
  image_filename: string;
}
```

---

## 🔒 **Protected Fields** (Never Updated)

These fields are **preserved** and **never modified** by the enhancement script:

- ✅ `scientific_name` (Primary Key)
- ✅ `common_name`
- ✅ `water_type` (stays "saltwater"/"freshwater"/"mixed", NOT changed to "marine")
- ✅ `countries` (country code array, NOT replaced with distribution_regions)
- ✅ `fao_areas` (number array, NOT changed to strings or null)
- ✅ `family`
- ✅ `genus`
- ✅ `species`
- ✅ `spec_code`
- ✅ All other existing fields

---

## 📝 **Example Update**

### **Before Enhancement**
```json
{
  "scientific_name": "Dentex dentex",
  "common_name": "Common dentex",
  "family": "Sparidae",
  "genus": "Dentex",
  "water_type": "saltwater",
  "countries": ["MT", "IT", "GR", "ES"],
  "fao_areas": [37, 27],
  "depth_min": 15,
  "depth_max": 200,
  "is_toxic": false,
  "description": null,
  "toxicity_mechanism": null
}
```

### **After Enhancement**
```json
{
  "scientific_name": "Dentex dentex",  // ✅ PRESERVED
  "common_name": "Common dentex",       // ✅ PRESERVED
  "family": "Sparidae",                // ✅ PRESERVED
  "genus": "Dentex",                   // ✅ PRESERVED
  "water_type": "saltwater",          // ✅ PRESERVED (NOT changed to "marine")
  "countries": ["MT", "IT", "GR", "ES"], // ✅ PRESERVED
  "fao_areas": [37, 27],               // ✅ PRESERVED
  
  // ➕ UPDATED FIELDS
  "description": "Common dentex is a demersal fish species found in the Mediterranean Sea and Eastern Atlantic. It inhabits rocky and sandy bottoms at depths of 15-200 meters. This species is highly prized by anglers for its excellent taste and fighting ability.",
  "last_updated": "2025-12-10T15:30:45.123Z",
  "depth_min": 15,                     // Updated if canonical provides better data
  "depth_max": 200,                    // Updated if canonical provides better data
  
  // ➕ NEW FIELD: Enhanced Metadata
  "enhanced_metadata": {
    "canonical_record": {
      "scientific_name": "Dentex dentex",
      "common_names": ["Common dentex", "Dentice"],
      "water_type": "marine",
      "taxonomy": {
        "family": "Sparidae",
        "genus": "Dentex"
      },
      "habitat_type": ["demersal", "reef-associated"],
      "depth_range_m": { "min": 15, "max": 200 },
      "angler_depth_notes": "Most angling success occurs between 30–80 m over rocky structure.",
      "distribution_regions": ["Mediterranean Sea", "Eastern Atlantic"],
      "fao_areas": ["37", "27"],
      "fishing_methods": ["bottom bait", "jigging"],
      "typical_size_cm": { "common": 40, "max": 100 },
      "trophy_threshold_cm": 70,
      "diet": ["fish", "crustaceans", "cephalopods"],
      "risk_flags": {
        "toxic_to_eat": false,
        "toxic_to_handle": false,
        "toxicity_types": []
      },
      "description": "Common dentex is a demersal fish...",
      "toxicity_mechanism": null,
      "confidence": {
        "depth_range_m": "high",
        "distribution_regions": "high",
        "fao_areas": "high",
        "fishing_methods": "high",
        "trophy_threshold_cm": "medium",
        "risk_flags": "high"
      },
      "data_sources": [
        {
          "source": "FishBase",
          "reference_id": "Dentex_dentex",
          "fields": ["depth_range_m", "distribution", "fao_areas", "habitat_type"]
        }
      ],
      "image_filename": "dentexdentex.png",
      "missing_fields": [],
      "needs_review": false
    },
    "enriched_at": "2025-12-10T15:30:45.123Z",
    "distribution_regions": ["Mediterranean Sea", "Eastern Atlantic"],
    "fishing_methods": ["bottom bait", "jigging"],
    "typical_size_cm": { "common": 40, "max": 100 },
    "trophy_threshold_cm": 70,
    "confidence": { /* ... */ },
    "needs_review": false,
    "missing_fields": [],
    "data_sources": [ /* ... */ ],
    "image_filename": "dentexdentex.png"
  }
}
```

---

## 🔍 **DynamoDB Update Operation**

### **Update Expression**
```javascript
SET 
  #attr1 = :val1,      // description
  #attr2 = :val2,      // last_updated
  #attr3 = :val3,      // is_toxic (if toxic)
  #attr4 = :val4,      // toxicity_mechanism (if toxic)
  #attr5 = :val5,      // depth_min (if available)
  #attr6 = :val6,      // depth_max (if available)
  #attr7 = :val7       // enhanced_metadata
```

### **Key Used**
```javascript
{
  scientific_name: "Dentex dentex"
}
```

---

## 📊 **Update Statistics**

### **Fields Always Updated**
- `description` - ✅ Always
- `last_updated` - ✅ Always
- `enhanced_metadata` - ✅ Always

### **Fields Conditionally Updated**
- `is_toxic` - ⚠️ Only if fish is toxic
- `toxicity_mechanism` - ⚠️ Only if fish is toxic
- `depth_min` - ⚠️ Only if canonical record provides depth
- `depth_max` - ⚠️ Only if canonical record provides depth

---

## 🛡️ **Safety Checks**

The script includes runtime safety checks to ensure:
1. ✅ Protected fields are never overwritten
2. ✅ Only safe fields are updated
3. ✅ Backend compatibility is maintained
4. ✅ Data integrity is preserved

If the script attempts to overwrite a protected field, it will:
- ❌ Log an error
- ❌ Skip the update
- ❌ Continue with next record

---

## 🔗 **Related Documentation**

- **Backend Compatibility**: See `BACKEND_COMPATIBILITY.md`
- **Cost Analysis**: See `COST_ANALYSIS.md`
- **Enhancement Script**: See `ENHANCE_FISH_DATA.md`

---

## 📍 **AWS Console Links**

To view the table in AWS Console:
```
https://eu-central-1.console.aws.amazon.com/dynamodbv2/home?region=eu-central-1#table?name=fish-api-microservice-species-prod
```

To query a specific species:
```bash
aws dynamodb get-item \
  --table-name fish-api-microservice-species-prod \
  --key '{"scientific_name": {"S": "Dentex dentex"}}' \
  --region eu-central-1
```

