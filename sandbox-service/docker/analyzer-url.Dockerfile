FROM mcr.microsoft.com/playwright/python:v1.42.0-jammy

RUN pip install --no-cache-dir playwright mitmproxy
RUN playwright install chromium

RUN useradd -r -s /bin/false analyzer
USER analyzer
WORKDIR /workspace
