#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

mkdir -p .local/codespaces
rm -f .local/codespaces/setup-complete
npm ci --include=dev
python3 -m venv .venv
.venv/bin/python -m pip install --upgrade pip
# CPU wheels avoid several GB of unnecessary CUDA packages.
.venv/bin/python -m pip install torch==2.15.0 torchvision==0.29.2 --index-url https://download.pytorch.org/whl/cpu
.venv/bin/python -m pip install -r services/recognition/requirements.txt
.venv/bin/python services/recognition/setup_model.py
touch .local/codespaces/setup-complete
echo "Dependencies and real YOLO/CLIP weights are ready."
