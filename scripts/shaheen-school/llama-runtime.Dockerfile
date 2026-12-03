# Runtime libraries required by the official llama.cpp Ubuntu CPU build.
FROM ubuntu:24.04

RUN apt-get update \
  && apt-get install -y --no-install-recommends libgomp1 curl ffmpeg \
  && apt-get clean \
  && rm -rf /var/lib/apt/lists/*
