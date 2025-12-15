#!/usr/bin/env python3
"""
Download FishBase data from Hugging Face and convert Parquet to JSON

This script downloads the essential FishBase tables from Hugging Face,
converts them from Parquet format to JSON, and prepares them for upload to S3.

Requirements:
    pip install pandas pyarrow requests

Usage:
    python3 scripts/download-fishbase.py

Output:
    - data/species.json (~5 MB, 35K rows)
    - data/country.json (~15 MB, 200K rows)
    - data/faoareas.json (~3 MB, 50K rows)
    - data/comnames.json (~10 MB, 150K rows)
    - data/ecology.json (~2 MB, 35K rows)
"""

import os
import pandas as pd
import time

# Hugging Face dataset base URL
# Note: The dataset has been converted to Parquet format
HF_BASE = "https://huggingface.co/datasets/cboettig/fishbase/resolve/refs%2Fconvert%2Fparquet/default/train"

# Output directory
OUTPUT_DIR = "data"

# Tables to download (essential for Lishka app)
# The Hugging Face dataset is in a single Parquet file: 0000.parquet
# It contains all the FishBase tables
TABLES = {
    "fishbase": {
        "url": f"{HF_BASE}/0000.parquet",
        "description": "Complete FishBase dataset (all tables)",
    },
}


def main():
    print("🐟 FishBase Data Download & Conversion")
    print("=" * 50)
    print()

    # Create output directory
    if not os.path.exists(OUTPUT_DIR):
        os.makedirs(OUTPUT_DIR)
        print(f"✅ Created {OUTPUT_DIR}/ directory")

    total_rows = 0
    total_size_mb = 0

    # Download and convert each table
    for table_name, config in TABLES.items():
        print(f"\n📥 Processing: {table_name}")
        print(f"   Description: {config['description']}")
        print(f"   URL: {config['url']}")

        try:
            start_time = time.time()

            # Download and read Parquet
            print(f"   Downloading Parquet file...")
            df = pd.read_parquet(config["url"])

            # Convert to JSON
            output_file = os.path.join(OUTPUT_DIR, f"{table_name}.json")
            print(f"   Converting to JSON...")
            df.to_json(output_file, orient="records", indent=2)

            # Get file size
            file_size = os.path.getsize(output_file) / (1024 * 1024)  # MB
            duration = time.time() - start_time

            print(f"   ✅ Success!")
            print(f"      Rows: {len(df):,}")
            print(f"      Size: {file_size:.2f} MB")
            print(f"      Duration: {duration:.1f}s")
            print(f"      Saved to: {output_file}")

            total_rows += len(df)
            total_size_mb += file_size

        except Exception as e:
            print(f"   ❌ Error: {e}")
            continue

    # Summary
    print("\n" + "=" * 50)
    print("📊 Summary")
    print("=" * 50)
    print(f"   Total rows: {total_rows:,}")
    print(f"   Total size: {total_size_mb:.2f} MB")
    print(f"   Output dir: {OUTPUT_DIR}/")
    print()
    print("✅ Conversion complete!")
    print()
    print("📤 Next steps:")
    print("   1. Run: bash scripts/upload-to-s3.sh")
    print("   2. Run: serverless invoke --function syncData --stage dev")
    print()


if __name__ == "__main__":
    main()

