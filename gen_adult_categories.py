#!/usr/bin/env python3
"""Emit the canonical Unrestricted taxonomy TypeScript module.

The taxonomy is now authored directly in lib/adult-categories.ts so that
hierarchy, stable IDs, cross-domain terms and application helpers remain in
one source of truth. This compatibility script prints that canonical module
for existing generation/parity workflows.
"""
from pathlib import Path

source = Path(__file__).resolve().parent / "lib" / "adult-categories.ts"
print(source.read_text(encoding="utf-8"), end="")
