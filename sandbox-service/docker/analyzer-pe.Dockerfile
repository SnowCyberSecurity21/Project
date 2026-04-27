FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends libmagic1 yara && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir pefile yara-python
RUN useradd -r -s /bin/false analyzer
USER analyzer
WORKDIR /workspace
