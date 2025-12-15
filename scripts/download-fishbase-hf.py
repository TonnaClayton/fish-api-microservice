#!/usr/bin/env python3
"""
Download FishBase data from Hugging Face and extract essential tables

The FishBase dataset on Hugging Face is stored as multiple Parquet files.
We'll download and process only the tables we need for the Lishka app.

Requirements:
    pip install pandas pyarrow huggingface-hub

Usage:
    python3 scripts/download-fishbase-hf.py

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
from huggingface_hub import hf_hub_download, list_repo_files

# Hugging Face repository
REPO_ID = "cboettig/fishbase"

# Output directory
OUTPUT_DIR = "data"

# Tables we need (matching FishBase table names)
REQUIRED_TABLES = ["species", "country", "faoareas", "comnames", "ecology"]


def main():
    print("🐟 FishBase Data Download from Hugging Face")
    print("=" * 50)
    print(f"Repository: {REPO_ID}")
    print()

    # Create output directory
    if not os.path.exists(OUTPUT_DIR):
        os.makedirs(OUTPUT_DIR)
        print(f"✅ Created {OUTPUT_DIR}/ directory")

    print("\n📋 Listing available files in repository...")
    try:
        files = list_repo_files(REPO_ID, repo_type="dataset")
        parquet_files = [f for f in files if f.endswith(".parquet")]
        print(f"✅ Found {len(parquet_files)} Parquet files")
        
        # Show first few files
        print("\nAvailable Parquet files:")
        for f in parquet_files[:10]:
            print(f"   - {f}")
        if len(parquet_files) > 10:
            print(f"   ... and {len(parquet_files) - 10} more")
    except Exception as e:
        print(f"❌ Error listing files: {e}")
        print("\n💡 Trying alternative download method...")

    total_rows = 0
    total_size_mb = 0

    # Try to download each required table
    for table_name in REQUIRED_TABLES:
        print(f"\n📥 Processing: {table_name}")
        
        try:
            start_time = time.time()

            # Try different possible file paths
            # Based on actual Hugging Face structure: data/fb/v19.04/parquet/*.parquet
            possible_paths = [
                f"data/fb/v19.04/parquet/{table_name}.parquet",
            ]

            df = None
            successful_path = None

            for path in possible_paths:
                try:
                    print(f"   Trying path: {path}")
                    local_path = hf_hub_download(
                        repo_id=REPO_ID,
                        filename=path,
                        repo_type="dataset",
                    )
                    df = pd.read_parquet(local_path)
                    successful_path = path
                    print(f"   ✅ Success with: {path}")
                    break
                except Exception as path_error:
                    print(f"   ❌ Not found: {path}")
                    continue

            if df is None:
                print(f"   ⚠️  Could not find {table_name} table, skipping...")
                continue

            # Convert to JSON
            output_file = os.path.join(OUTPUT_DIR, f"{table_name}.json")
            print(f"   Converting to JSON...")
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

            total_rows += len(df)
            total_size_mb += file_size

        except Exception as e:
            print(f"   ❌ Error processing {table_name}: {e}")
            continue

    # Summary
    print("\n" + "=" * 50)
    print("📊 Summary")
    print("=" * 50)
    print(f"   Total rows: {total_rows:,}")
    print(f"   Total size: {total_size_mb:.2f} MB")
    print(f"   Output dir: {OUTPUT_DIR}/")
    print()

    if total_rows > 0:
        print("✅ Download complete!")
        print()
        print("📤 Next steps:")
        print("   1. Run: bash scripts/upload-to-s3.sh")
        print("   2. Run: serverless invoke --function syncData --stage dev")
    else:
        print("❌ No data downloaded!")
        print()
        print("💡 The Hugging Face repository structure may have changed.")
        print("   Please check: https://huggingface.co/datasets/cboettig/fishbase")
    print()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\n⚠️  Download interrupted by user")
    except Exception as e:
        print(f"\n\n❌ Fatal error: {e}")
        print("\n💡 Please check:")
        print("   1. Internet connection")
        print("   2. Python packages installed: pip install pandas pyarrow huggingface-hub")
        print("   3. Hugging Face repository exists: https://huggingface.co/datasets/cboettig/fishbase")

