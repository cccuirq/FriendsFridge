FROM mcr.microsoft.com/devcontainers/python:1-3.11-bookworm

# OpenCV and the MongoDB binary need these Linux runtime libraries.
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 libglib2.0-0 libssl3 curl \
    && rm -rf /var/lib/apt/lists/*
