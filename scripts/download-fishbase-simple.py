#!/usr/bin/env python3
"""
Download FishBase data from Hugging Face

Simple, working script to download the 5 essential FishBase tables.

Requirements:
    pip install pandas pyarrow huggingface-hub

Usage:
    python3 scripts/download-fishbase-simple.py

Output:
    - data/species.json (~5 MB)
    - data/country.json (~15 MB)
    - data/faoareas.json (~3 MB)
    - data/comnames.json (~10 MB)
    - data/ecology.json (~2 MB)
"""

import os
import pandas as pd
import time
from huggingface_hub import hf_hub_download

# Hugging Face repository
REPO_ID = "cboettig/fishbase"

# Use latest version
VERSION = "v24.07"

# Output directory
OUTPUT_DIR = "data"

# Tables we need - using v19.04 since it has all tables
# v24.07 may not have all tables, so we use v19.04 as baseline
TABLES = {
    "species": f"data/fb/v19.04/parquet/species.parquet",
    "country": f"data/fb/v19.04/parquet/country.parquet",
    "faoareas": f"data/fb/{VERSION}/parquet/faoareas.parquet",  # Use latest for FAO
    "comnames": f"data/fb/v19.04/parquet/comnames.parquet",
    "ecology": f"data/fb/{VERSION}/parquet/ecology.parquet",  # Use latest for ecology
}


def main():
    print("🐟 FishBase Data Download from Hugging Face")
    print("=" * 50)
    print(f"Repository: {REPO_ID}")
    print(f"Version: {VERSION} (mixed with v19.04 for complete tables)")
    print()

    # Create output directory
    if not os.path.exists(OUTPUT_DIR):
        os.makedirs(OUTPUT_DIR)
        print(f"✅ Created {OUTPUT_DIR}/ directory\n")

    total_rows = 0
    total_size_mb = 0
    successful = 0

    # Download each table
    for table_name, file_path in TABLES.items():
        print(f"📥 Downloading: {table_name}")
        print(f"   Path: {file_path}")
        
        try:
            start_time = time.time()

            # Download from Hugging Face
            local_path = hf_hub_download(
                repo_id=REPO_ID,
                filename=file_path,
                repo_type="dataset",
            )
            print(f"   ✅ Downloaded to: {local_path}")

            # Read Parquet file
            print(f"   📖 Reading Parquet...")
            df = pd.read_parquet(local_path)

            # Convert to JSON
            output_file = os.path.join(OUTPUT_DIR, f"{table_name}.json")
            print(f"   💾 Converting to JSON...")
            df.to_json(output_file, orient="records", indent=2)

            # Get file size
            file_size = os.path.getsize(output_file) / (1024 * 1024)  # MB
            duration = time.time() - start_time

            print(f"   ✅ Success!")
            print(f"      Rows: {len(df):,}")
            print(f"      Columns: {len(df.columns)}")
            print(f"      Size: {file_size:.2f} MB")
            print(f"      Duration: {duration:.1f}s")
            print(f"      Saved to: {output_file}")
            print()

            total_rows += len(df)
            total_size_mb += file_size
            successful += 1

        except Exception as e:
            print(f"   ❌ Error: {e}")
            print()
            continue

    # Summary
    print("=" * 50)
    print("📊 Summary")
    print("=" * 50)
    print(f"   Tables downloaded: {successful}/{len(TABLES)}")
    print(f"   Total rows: {total_rows:,}")
    print(f"   Total size: {total_size_mb:.2f} MB")
    print(f"   Output dir: {OUTPUT_DIR}/")
    print()

    if successful == len(TABLES):
        print("🎉 All tables downloaded successfully!")
        print()
        print("📤 Next steps:")
        print("   1. Run: bash scripts/upload-to-s3.sh")
        print("   2. Run: npm run sync:dev")
    elif successful > 0:
        print(f"⚠️  Only {successful}/{len(TABLES)} tables downloaded")
        print("   Check errors above")
    else:
        print("❌ No tables downloaded!")
        print("   Please check your internet connection and try again")
    print()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\n⚠️  Download interrupted by user")
    except Exception as e:
        print(f"\n\n❌ Fatal error: {e}")
        import traceback
        traceback.print_exc()

