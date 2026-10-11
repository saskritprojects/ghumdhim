"""
Download Kaggle Nepal tourism datasets for GhumDhim ML enrichment.

Auth (first match wins):
  1) env KAGGLE_API_TOKEN (modern KGAT_ token)
  2) server/.env KAGGLE_API_TOKEN
  3) ~/.kaggle/access_token
  4) legacy KAGGLE_USERNAME + KAGGLE_KEY / ~/.kaggle/kaggle.json

Datasets:
  - manohardahal55/nepali-tourism-destinations
  - bibekrai44/nepal-treking-dataset
  - ashutoshchapagain/district-wise-climate-and-crop-data-of-nepal
"""

from __future__ import annotations

import json
import os
import sys
import zipfile
from pathlib import Path
from typing import Dict, List, Optional, Tuple


def _repo_root() -> Path:
    return Path(__file__).resolve().parents[2]


def _load_dotenv(path: Path) -> Dict[str, str]:
    values: Dict[str, str] = {}
    if not path.exists():
        return values
    for raw in path.read_text(encoding="utf-8-sig").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip().lstrip("\ufeff")
        value = value.strip().strip('"').strip("'")
        if key:
            values[key] = value
            if key not in os.environ or not str(os.environ.get(key) or "").strip():
                os.environ[key] = value
    return values


def resolve_api_token() -> str:
    token = (os.environ.get("KAGGLE_API_TOKEN") or "").strip()
    if token:
        return token

    loaded = _load_dotenv(_repo_root() / "server" / ".env")
    token = (loaded.get("KAGGLE_API_TOKEN") or os.environ.get("KAGGLE_API_TOKEN") or "").strip()
    if token:
        return token

    access_token = Path.home() / ".kaggle" / "access_token"
    if access_token.exists():
        return access_token.read_text(encoding="utf-8").strip()
    return ""


def resolve_legacy_credentials() -> Tuple[str, str]:
    user = (os.environ.get("KAGGLE_USERNAME") or "").strip()
    key = (os.environ.get("KAGGLE_KEY") or "").strip()
    if user and key:
        return user, key

    loaded = _load_dotenv(_repo_root() / "server" / ".env")
    user = (loaded.get("KAGGLE_USERNAME") or os.environ.get("KAGGLE_USERNAME") or "").strip()
    key = (loaded.get("KAGGLE_KEY") or os.environ.get("KAGGLE_KEY") or "").strip()
    if user and key:
        return user, key

    kaggle_json = Path.home() / ".kaggle" / "kaggle.json"
    if kaggle_json.exists():
        data = json.loads(kaggle_json.read_text(encoding="utf-8"))
        user = str(data.get("username") or "").strip()
        key = str(data.get("key") or "").strip()
        if user and key:
            return user, key
    return "", ""


def prepare_auth() -> str:
    """
    Prepare auth for the kaggle package.
    Prefer modern access token; fall back to legacy username/key.
    Returns auth mode label.
    """
    kaggle_dir = Path.home() / ".kaggle"
    kaggle_dir.mkdir(parents=True, exist_ok=True)

    token = resolve_api_token()
    if token:
        # Keep both env + file; some kaggle versions consume env on import.
        os.environ["KAGGLE_API_TOKEN"] = token
        access_token = kaggle_dir / "access_token"
        access_token.write_text(token, encoding="utf-8")
        try:
            os.chmod(access_token, 0o600)
        except Exception:
            pass
        return "access_token"

    user, key = resolve_legacy_credentials()
    if user and key:
        os.environ["KAGGLE_USERNAME"] = user
        os.environ["KAGGLE_KEY"] = key
        conf = kaggle_dir / "kaggle.json"
        conf.write_text(json.dumps({"username": user, "key": key}), encoding="utf-8")
        try:
            os.chmod(conf, 0o600)
        except Exception:
            pass
        return "legacy_key"

    return ""


DATASETS: List[Tuple[str, str]] = [
    ("manohardahal55/nepali-tourism-destinations", "nepali_tourism_destinations"),
    ("bibekrai44/nepal-treking-dataset", "nepal_trekking"),
    ("ashutoshchapagain/district-wise-climate-and-crop-data-of-nepal", "nepal_climate_district"),
]


def get_api():
    # Import after env/token file is prepared. Prefer pre-authenticated kaggle.api
    # because some versions consume KAGGLE_API_TOKEN on import.
    import kaggle

    api = getattr(kaggle, "api", None)
    if api is not None:
        if not getattr(api, "_authenticated", False):
            try:
                api.authenticate()
            except Exception:
                pass
        return api

    from kaggle.api.kaggle_api_extended import KaggleApi

    api = KaggleApi()
    api.authenticate()
    return api


def download_dataset(api, slug: str, folder_name: str, out_root: Path) -> Path:
    target = out_root / folder_name
    target.mkdir(parents=True, exist_ok=True)
    print(f"Downloading {slug} -> {target}")
    api.dataset_download_files(slug, path=str(target), unzip=True, quiet=False)
    for zpath in target.glob("*.zip"):
        with zipfile.ZipFile(zpath, "r") as zf:
            zf.extractall(target)
        zpath.unlink(missing_ok=True)
    return target


def main() -> None:
    mode = prepare_auth()
    if not mode:
        print(
            "Kaggle auth missing.\n\n"
            "Add to server/.env:\n"
            "  KAGGLE_API_TOKEN=KGAT_xxxxxxxx\n"
            "(from https://www.kaggle.com/settings → API → Create New Token)\n"
            "Then re-run: python ml/scripts/download_kaggle_datasets.py",
            file=sys.stderr,
        )
        sys.exit(1)

    print(f"Kaggle auth mode: {mode}")
    api = get_api()
    out_root = _repo_root() / "ml" / "datasets" / "kaggle"
    out_root.mkdir(parents=True, exist_ok=True)

    failed = []
    for slug, folder in DATASETS:
        try:
            path = download_dataset(api, slug, folder, out_root)
            files = sorted(p.name for p in path.rglob("*") if p.is_file())
            print(f"OK {slug}: {len(files)} files → {path}")
        except Exception as exc:
            failed.append((slug, str(exc)))
            print(f"FAILED {slug}: {exc}", file=sys.stderr)

    if failed:
        print(f"\n{len(failed)} dataset(s) failed. Others may still be usable.", file=sys.stderr)
        sys.exit(2)
    print(f"\nAll Kaggle datasets ready under {out_root}")


if __name__ == "__main__":
    main()
